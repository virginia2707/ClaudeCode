import {
  SKILL_KEYS, type Action, type DialogueChoice, type DialogueNode, type GameState, type LogEntry, type Mission,
  type MissionResult, type MissionRun, type Profile, type SkillKey, type Settings, type ToolId, type Effect,
} from './types';
import type { Content } from './content-types';
import { evaluate } from './conditions';
import { applyDayCouplings, applyEffect } from './effects';
import { initialIndicators, clampRound } from './indicators';
import { addMemory, applyNpcDelta, initialNpcState } from './npc';
import { resolveAssignment } from './assign';
import { awardBadges, checkPromotion, starsFor, xpForScore } from './career';
import { buildDebrief } from './debrief';

export const SCHEMA_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  sound: true, reduceMotion: false, theme: 'dark', textScale: 1, aiCoachEnabled: false, locale: 'fr',
};

export function createGame(profile: Profile, content: Content, now = Date.now()): GameState {
  const npcs: GameState['npcs'] = {};
  for (const id of Object.keys(content.npcs)) npcs[id] = initialNpcState(content.npcs[id]);
  return {
    schemaVersion: SCHEMA_VERSION, createdAt: now, profile, day: 1,
    indicators: initialIndicators(), npcs,
    skills: Object.fromEntries(SKILL_KEYS.map((k) => [k, 0])) as GameState['skills'],
    xp: 0, grade: 0, completed: {}, flags: [], promises: [], delayed: [], badges: [], history: [],
    settings: { ...DEFAULT_SETTINGS }, premium: false, toolsUsed: {},
  };
}

export const cloneState = <T,>(s: T): T => JSON.parse(JSON.stringify(s)) as T;

// ---------------------------------------------------------------- démarrage

export interface StartOptions { replay?: boolean }

/** Démarre une mission. Applique d'abord les conséquences différées arrivées à échéance. */
export function startMission(state: GameState, mission: Mission, content: Content, opts: StartOptions = {}): { ok: boolean; error?: string } {
  if (state.run && !state.run.finished) return { ok: false, error: 'Une mission est déjà en cours.' };
  if (mission.minGrade > state.grade && !opts.replay) return { ok: false, error: 'Grade insuffisant pour cette mission.' };
  const run: MissionRun = {
    missionId: mission.id, timeLeft: mission.time, done: [], infos: [], flags: [], points: 0, pointsLog: [],
    mobilised: {}, firedEvents: [], log: [], briefing: [], toolResults: {}, pendingNotifications: [],
    startIndicators: { ...state.indicators },
    startNpc: Object.fromEntries(Object.entries(state.npcs).map(([id, n]) => [id, { trust: n.trust, motivation: n.motivation, satisfaction: n.satisfaction, workload: n.workload }])),
    finished: false, replay: !!opts.replay,
  };
  state.run = run;

  if (!opts.replay) {
    // 1. conséquences différées arrivées à échéance
    const due = state.delayed.filter((d) => d.dueDay <= state.day);
    state.delayed = state.delayed.filter((d) => d.dueDay > state.day);
    for (const d of due) {
      const t = applyEffect(state, d.effect, { missionId: mission.id, source: `delayed:${d.label}` });
      run.briefing.push({ kind: 'delayed', text: d.label, ...t });
    }
    // 2. promesses échues non tenues
    for (const p of state.promises) {
      if (p.status === 'pending' && p.dueDay <= state.day) {
        p.status = 'broken';
        applyNpcDelta(state, p.npc, { trust: -15, satisfaction: -8 });
        addMemory(state, { npc: p.npc, text: `Promesse non tenue : ${p.text}`, valence: -1 }, mission.id);
        run.briefing.push({ kind: 'promise', text: `Promesse non tenue envers ${content.npcs[p.npc]?.name ?? p.npc} : « ${p.text} ». Sa confiance baisse.` });
      }
    }
    run.startIndicators = { ...state.indicators };
    run.startNpc = Object.fromEntries(Object.entries(state.npcs).map(([id, n]) => [id, { trust: n.trust, motivation: n.motivation, satisfaction: n.satisfaction, workload: n.workload }]));
  }
  return { ok: true };
}

// ---------------------------------------------------------------- actions

const actionOf = (m: Mission, id: string): Action | undefined => m.actions.find((a) => a.id === id);

export type Availability = { ok: true } | { ok: false; reason: string };

export function actionAvailability(state: GameState, mission: Mission, action: Action): Availability {
  const run = state.run;
  if (!run || run.finished || run.missionId !== mission.id) return { ok: false, reason: 'Aucune mission en cours.' };
  if (run.dialogue) return { ok: false, reason: 'Une conversation est en cours.' };
  if (run.done.includes(action.id) && !action.repeatable) return { ok: false, reason: 'Déjà effectué.' };
  if (run.timeLeft < action.cost) return { ok: false, reason: 'Pas assez de temps aujourd’hui.' };
  if (!evaluate(action.availableIf, state, run)) return { ok: false, reason: action.lockedHint ?? 'Pas encore disponible.' };
  if (action.group) {
    const other = mission.actions.find((a) => a.group === action.group && a.id !== action.id && run.done.includes(a.id));
    if (other) return { ok: false, reason: 'Incompatible avec une stratégie déjà engagée.' };
  }
  return { ok: true };
}

export interface PerformOptions { assignment?: Record<string, string>; toolQuality?: number }
export interface PerformResult { ok: boolean; error?: string; lines: string[]; dialogueStarted?: boolean }

function gainSkills(run: MissionRun, tags: SkillKey[] | undefined, points: number | undefined) {
  if (!tags?.length) return;
  const g = Math.max(1, (points ?? 0) > 0 ? (points as number) : 1);
  for (const t of tags) run.mobilised[t] = (run.mobilised[t] ?? 0) + g;
}

function pushLog(run: MissionRun, e: LogEntry) { run.log.push(e); }

export function performAction(
  state: GameState, mission: Mission, content: Content, actionId: string, opts: PerformOptions = {},
): PerformResult {
  const action = actionOf(mission, actionId);
  if (!action) return { ok: false, error: 'Action inconnue.', lines: [] };
  const av = actionAvailability(state, mission, action);
  if (!av.ok) return { ok: false, error: av.reason, lines: [] };
  const run = state.run as MissionRun;
  const ctx = { missionId: mission.id, source: action.label };
  const lines: string[] = [];
  let cost = action.cost;
  let effect: Effect | undefined = action.effect;
  let points = action.points ?? 0;
  let skillOk = true;

  if (action.kind === 'assign' && action.assign) {
    const assignment = opts.assignment ?? {};
    const res = resolveAssignment(action.assign, assignment, state, Object.fromEntries(Object.entries(content.npcs).map(([id, n]) => [id, n.skills])));
    if (res.extraTime > run.timeLeft - cost) return { ok: false, error: 'Pas assez de temps pour prendre ces tâches vous-même.', lines: [] };
    cost += res.extraTime;
    effect = mergeEffects(effect, res.effect);
    lines.push(...res.lines);
    points += 0; // les points de la répartition sont dans l'effet
  }
  if (action.kind === 'tool') {
    const q = opts.toolQuality ?? 0;
    const min = action.tool?.minQuality ?? 60;
    run.toolResults[action.tool?.id ?? 'unknown'] = q;
    const id = action.tool?.id as ToolId;
    state.toolsUsed[id] = (state.toolsUsed[id] ?? 0) + 1;
    if (q < min) {
      skillOk = false; effect = undefined; points = 0;
      lines.push(`Outil utilisé mais incomplet (qualité ${q}/100, seuil ${min}) : l’effet attendu n’est pas obtenu. Reprenez-le pour mieux cadrer.`);
    } else lines.push(`Outil bien utilisé (qualité ${q}/100).`);
  }

  run.timeLeft -= cost;
  run.done.push(action.id);

  if (action.reveals) {
    for (const i of action.reveals) {
      if (!run.infos.includes(i)) {
        run.infos.push(i);
        const info = mission.infos[i];
        if (info) pushLog(run, { kind: 'info', text: info.label, detail: info.text });
      }
    }
  }
  if (action.revealText) lines.push(action.revealText);

  let logDetail: LogEntry | undefined;
  const t = applyEffect(state, effect, ctx);
  logDetail = { kind: 'action', text: action.label, ...t };
  if (points) { run.points += points; run.pointsLog.push({ source: action.label, points }); }

  // issues contextuelles : première issue dont la condition est vraie
  const out = action.outcomes?.find((o) => evaluate(o.if, state, run));
  if (out) {
    lines.push(out.text);
    const t2 = applyEffect(state, out.effect, { missionId: mission.id, source: `${action.label} (issue)` });
    mergeDeltas(logDetail, t2);
    if (out.points) { run.points += out.points; run.pointsLog.push({ source: `${action.label} (issue)`, points: out.points }); points += out.points; }
  }
  if (skillOk) gainSkills(run, action.tags, points);
  logDetail.detail = lines.join(' ');
  pushLog(run, logDetail);

  let dialogueStarted = false;
  if (action.kind === 'talk' && action.dialogue) {
    const d = mission.dialogues[action.dialogue];
    if (d) {
      run.dialogue = { actionId: action.id, dialogueId: d.id, nodeId: d.start, transcript: [] };
      enterNode(state, mission, d.nodes[d.start]);
      dialogueStarted = true;
    }
  }
  if (!dialogueStarted) fireEvents(state, mission);
  return { ok: true, lines, dialogueStarted };
}

function mergeDeltas(base: LogEntry, add: Pick<LogEntry, 'deltas' | 'npcDeltas'>) {
  if (add.deltas) {
    base.deltas = { ...(base.deltas ?? {}) };
    for (const k of Object.keys(add.deltas) as (keyof NonNullable<LogEntry['deltas']>)[]) {
      base.deltas[k] = (base.deltas[k] ?? 0) + (add.deltas[k] ?? 0);
    }
  }
  if (add.npcDeltas) {
    base.npcDeltas = { ...(base.npcDeltas ?? {}) };
    for (const id of Object.keys(add.npcDeltas)) {
      base.npcDeltas[id] = { ...(base.npcDeltas[id] ?? {}) };
      for (const s of Object.keys(add.npcDeltas[id]) as ('trust' | 'motivation' | 'satisfaction' | 'workload')[]) {
        base.npcDeltas[id][s] = (base.npcDeltas[id][s] ?? 0) + (add.npcDeltas[id][s] ?? 0);
      }
    }
  }
}

export function mergeEffects(a: Effect | undefined, b: Effect | undefined): Effect | undefined {
  if (!a) return b;
  if (!b) return a;
  const sum = <K extends string>(x?: Partial<Record<K, number>>, y?: Partial<Record<K, number>>) => {
    const r: Partial<Record<K, number>> = { ...(x ?? {}) };
    for (const k of Object.keys(y ?? {}) as K[]) r[k] = (r[k] ?? 0) + (y?.[k] ?? 0);
    return r;
  };
  const npc: NonNullable<Effect['npc']> = { ...(a.npc ?? {}) };
  for (const id of Object.keys(b.npc ?? {})) npc[id] = sum(npc[id], b.npc?.[id]);
  return {
    ...a, ...b,
    ind: sum(a.ind, b.ind), npc, skills: sum(a.skills, b.skills),
    points: (a.points ?? 0) + (b.points ?? 0),
    flags: [...(a.flags ?? []), ...(b.flags ?? [])],
    memory: [...(a.memory ?? []), ...(b.memory ?? [])],
    delayed: [...(a.delayed ?? []), ...(b.delayed ?? [])],
    rel: [...(a.rel ?? []), ...(b.rel ?? [])],
    fulfil: [...(a.fulfil ?? []), ...(b.fulfil ?? [])],
  };
}

/** Événements conditionnels : déclenchés une seule fois quand leur condition devient vraie. */
export function fireEvents(state: GameState, mission: Mission): void {
  const run = state.run;
  if (!run) return;
  for (const ev of mission.events) {
    if (run.firedEvents.includes(ev.id)) continue;
    if (!evaluate(ev.if, state, run)) continue;
    run.firedEvents.push(ev.id);
    const t = applyEffect(state, ev.effect, { missionId: mission.id, source: `événement:${ev.title}` });
    run.log.push({ kind: 'event', text: ev.title, detail: ev.text, ...t });
    run.pendingNotifications.push({ title: ev.title, text: ev.text });
  }
}

// ---------------------------------------------------------------- dialogues

export interface RenderedNode {
  speaker: string; text: string; emotion: DialogueNode['emotion'];
  choices: { index: number; choice: DialogueChoice }[]; canContinue: boolean; ended: boolean;
}

export function currentNode(state: GameState, mission: Mission): RenderedNode | undefined {
  const dlg = state.run?.dialogue;
  if (!dlg) return undefined;
  const node = mission.dialogues[dlg.dialogueId]?.nodes[dlg.nodeId];
  if (!node) return undefined;
  let text = node.text;
  let emotion = node.emotion;
  for (const v of node.variants ?? []) {
    if (evaluate(v.if, state, state.run)) { text = v.text; emotion = v.emotion ?? emotion; break; }
  }
  const choices = (node.choices ?? [])
    .map((choice, index) => ({ index, choice }))
    .filter((c) => evaluate(c.choice.if, state, state.run));
  const hasChoices = choices.length > 0;
  return { speaker: node.speaker, text, emotion, choices, canContinue: !hasChoices && !!node.next && !node.end, ended: !hasChoices && (!node.next || !!node.end) };
}

function enterNode(state: GameState, mission: Mission, node: DialogueNode | undefined) {
  const run = state.run;
  if (!run?.dialogue || !node) return;
  const n = currentNodeText(state, mission, node);
  run.dialogue.transcript.push({ speaker: node.speaker, text: n });
  if (node.effect) {
    const t = applyEffect(state, node.effect, { missionId: mission.id, source: 'dialogue' });
    run.log.push({ kind: 'dialogue', text: `${node.speaker} réagit`, ...t });
  }
}

function currentNodeText(state: GameState, _m: Mission, node: DialogueNode): string {
  for (const v of node.variants ?? []) if (evaluate(v.if, state, state.run)) return v.text;
  return node.text;
}

export function chooseDialogue(state: GameState, mission: Mission, index: number): { ok: boolean; error?: string } {
  const run = state.run;
  const dlg = run?.dialogue;
  if (!run || !dlg) return { ok: false, error: 'Pas de conversation.' };
  const d = mission.dialogues[dlg.dialogueId];
  const node = d.nodes[dlg.nodeId];
  const choice = node.choices?.[index];
  if (!choice || !evaluate(choice.if, state, run)) return { ok: false, error: 'Choix indisponible.' };
  dlg.transcript.push({ speaker: 'player', text: choice.text, choice: true });
  const t = applyEffect(state, choice.effect, { missionId: mission.id, source: choice.text });
  if (choice.points) { run.points += choice.points; run.pointsLog.push({ source: choice.text, points: choice.points }); }
  gainSkills(run, choice.tags, choice.points);
  run.log.push({ kind: 'dialogue', text: choice.text, detail: choice.hint, ...t });
  if (choice.next) {
    dlg.nodeId = choice.next;
    enterNode(state, mission, d.nodes[choice.next]);
  } else closeDialogue(state, mission);
  return { ok: true };
}

export function advanceDialogue(state: GameState, mission: Mission): void {
  const run = state.run;
  const dlg = run?.dialogue;
  if (!run || !dlg) return;
  const d = mission.dialogues[dlg.dialogueId];
  const node = d.nodes[dlg.nodeId];
  if (node.next && !node.end) { dlg.nodeId = node.next; enterNode(state, mission, d.nodes[node.next]); }
  else closeDialogue(state, mission);
}

export function closeDialogue(state: GameState, mission: Mission): void {
  if (!state.run) return;
  state.run.dialogue = undefined;
  fireEvents(state, mission);
}

// ---------------------------------------------------------------- fin de journée

export function canFinish(state: GameState): boolean {
  return !!state.run && !state.run.finished && !state.run.dialogue;
}

export function pickEnding(state: GameState, mission: Mission) {
  return mission.endings.find((e) => evaluate(e.if, state, state.run)) ?? mission.endings[mission.endings.length - 1];
}

export function scorePct(run: MissionRun, mission: Mission): number {
  return Math.max(0, Math.min(100, Math.round((run.points / mission.maxPoints) * 100)));
}

export function finishMission(state: GameState, mission: Mission, content: Content): MissionResult {
  const run = state.run;
  if (!run || run.finished || run.missionId !== mission.id) throw new Error('Aucune mission à terminer.');
  if (run.dialogue) throw new Error('Terminez la conversation avant de clore la journée.');
  const indicatorsBefore = run.startIndicators;
  const pct = scorePct(run, mission);
  const stars = starsFor(pct);
  const ending = pickEnding(state, mission);
  const prev = state.completed[mission.id];

  // gains de compétence : pleins la première fois, réduits au rejeu (anti-farm)
  const factor = prev ? 0.5 : 1;
  const skillGains: Partial<Record<SkillKey, number>> = {};
  for (const k of Object.keys(run.mobilised) as SkillKey[]) {
    const g = Math.round((run.mobilised[k] ?? 0) * 2 * factor);
    if (g > 0) { skillGains[k] = g; state.skills[k] = Math.min(100, state.skills[k] + g); }
  }
  const newXp = xpForScore(mission.difficulty, pct);
  const oldXp = prev ? xpForScore(mission.difficulty, prev.best) : 0;
  const xpGained = Math.max(0, newXp - oldXp);
  state.xp += xpGained;

  state.completed[mission.id] = {
    best: Math.max(prev?.best ?? 0, pct),
    stars: Math.max(prev?.stars ?? 0, stars),
    plays: (prev?.plays ?? 0) + 1,
    endings: Array.from(new Set([...(prev?.endings ?? []), ending.id])),
  };

  // fin de journée : couplages entre variables
  const couplingNotes = applyDayCouplings(state);
  for (const n of couplingNotes) run.log.push({ kind: 'system', text: n });

  const debrief = buildDebrief(state, mission, content, ending, pct);
  run.finished = true;
  state.day += 1;
  const promoted = checkPromotion(state);
  const newBadges = awardBadges(state);

  const result: MissionResult = {
    missionId: mission.id, scorePct: pct, points: run.points, stars, endingId: ending.id, xpGained, skillGains,
    promoted, newBadges, debrief, indicatorsBefore, indicatorsAfter: { ...state.indicators }, day: state.day,
  };
  state.history.push(result);
  return result;
}

/** Conversation sauvegardée pour fermer proprement une mission (après la fin). */
export function clearRun(state: GameState): void { state.run = undefined; }

// ---------------------------------------------------------------- rejouer / bac à sable

/**
 * Rejouer une mission : on travaille sur une copie. Seuls le meilleur score, les étoiles, l'XP
 * (différentiel) et les badges sont reportés dans la partie d'origine ; les relations et
 * indicateurs de la carrière ne sont pas écrasés.
 */
export function startReplay(state: GameState, mission: Mission, content: Content): GameState {
  const copy = cloneState(state);
  copy.run = undefined;
  const r = startMission(copy, mission, content, { replay: true });
  if (!r.ok) throw new Error(r.error);
  return copy;
}

export function mergeReplay(original: GameState, replayed: GameState): void {
  original.completed = replayed.completed;
  original.xp = replayed.xp;
  original.skills = replayed.skills;
  original.grade = replayed.grade;
  original.badges = replayed.badges;
  original.toolsUsed = replayed.toolsUsed;
  original.history = replayed.history;
  original.run = undefined;
}

export { clampRound };
