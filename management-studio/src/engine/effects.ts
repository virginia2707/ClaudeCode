import {
  INDICATOR_KEYS, SKILL_KEYS, type Effect, type GameState, type IndicatorKey, type LogEntry,
  type NpcStat, type MissionRun,
} from './types';
import { clampRound, diffIndicators } from './indicators';
import { addMemory, applyNpcDelta, applyRelDelta } from './npc';

export interface ApplyContext { missionId: string; source: string }

/**
 * Applique un effet de façon déterministe. Toute modification des scores passe par ici :
 * le moteur de règles est la seule autorité (l'IA ne touche jamais aux scores directement).
 * Retourne les deltas observés (indicateurs + PNJ) pour le journal et le débriefing.
 */
export function applyEffect(
  state: GameState, effect: Effect | undefined, ctx: ApplyContext,
): Pick<LogEntry, 'deltas' | 'npcDeltas'> {
  if (!effect) return {};
  const run: MissionRun | undefined = state.run;
  const before = { ...state.indicators };
  const npcBefore: Record<string, Record<NpcStat, number>> = {};
  for (const id of Object.keys(state.npcs)) {
    const n = state.npcs[id];
    npcBefore[id] = { trust: n.trust, motivation: n.motivation, satisfaction: n.satisfaction, workload: n.workload };
  }

  if (effect.ind) {
    for (const k of Object.keys(effect.ind) as IndicatorKey[]) {
      if (!INDICATOR_KEYS.includes(k)) continue;
      state.indicators[k] = clampRound(state.indicators[k] + (effect.ind[k] ?? 0));
    }
  }
  if (effect.npc) for (const id of Object.keys(effect.npc)) applyNpcDelta(state, id, effect.npc[id]);
  if (effect.rel) applyRelDelta(state, effect.rel);
  if (effect.flags) for (const f of effect.flags) setFlag(state, run, f);
  if (effect.unflags) for (const f of effect.unflags) unsetFlag(state, run, f);
  if (effect.skills) {
    for (const k of Object.keys(effect.skills) as (typeof SKILL_KEYS)[number][]) {
      if (run) run.mobilised[k] = (run.mobilised[k] ?? 0) + (effect.skills[k] ?? 0);
    }
  }
  if (typeof effect.points === 'number' && run) {
    run.points += effect.points;
    run.pointsLog.push({ source: ctx.source, points: effect.points });
  }
  if (effect.memory) for (const m of effect.memory) addMemory(state, m, ctx.missionId);
  if (effect.promise) {
    const p = effect.promise;
    if (!state.promises.some((x) => x.id === p.id)) {
      state.promises.push({ id: p.id, npc: p.npc, text: p.text, madeDay: state.day, dueDay: state.day + p.inDays, status: 'pending' });
    }
  }
  if (effect.fulfil) {
    for (const id of effect.fulfil) {
      const p = state.promises.find((x) => x.id === id);
      if (p && p.status === 'pending') {
        p.status = 'kept';
        applyNpcDelta(state, p.npc, { trust: 8, satisfaction: 4 });
        addMemory(state, { npc: p.npc, text: `Promesse tenue : ${p.text}`, valence: 1 }, ctx.missionId);
      }
    }
  }
  if (effect.delayed) {
    for (const d of effect.delayed) {
      state.delayed.push({ dueDay: state.day + d.inDays, label: d.label, effect: d.effect, source: ctx.missionId });
    }
  }

  const deltas = diffIndicators(before, state.indicators);
  const npcDeltas: Record<string, Partial<Record<NpcStat, number>>> = {};
  for (const id of Object.keys(state.npcs)) {
    const n = state.npcs[id];
    const d: Partial<Record<NpcStat, number>> = {};
    for (const s of ['trust', 'motivation', 'satisfaction', 'workload'] as NpcStat[]) {
      if (n[s] !== npcBefore[id][s]) d[s] = n[s] - npcBefore[id][s];
    }
    if (Object.keys(d).length) npcDeltas[id] = d;
  }
  return { deltas, npcDeltas };
}

export function setFlag(state: GameState, run: MissionRun | undefined, f: string): void {
  if (f.startsWith('g:')) { if (!state.flags.includes(f)) state.flags.push(f); }
  else if (run && !run.flags.includes(f)) run.flags.push(f);
}
export function unsetFlag(state: GameState, run: MissionRun | undefined, f: string): void {
  if (f.startsWith('g:')) state.flags = state.flags.filter((x) => x !== f);
  else if (run) run.flags = run.flags.filter((x) => x !== f);
}

/**
 * Couplages entre variables appliqués à la fin de chaque journée :
 * surcharge -> motivation/qualité, démotivation -> productivité, confiance -> cohésion,
 * et convergence des indicateurs d'équipe vers l'état réel des collaborateurs.
 */
export function applyDayCouplings(state: GameState): string[] {
  const notes: string[] = [];
  const ind = state.indicators;
  const nIds = Object.keys(state.npcs);
  if (nIds.length) {
    const avg = (s: NpcStat) => nIds.reduce((t, id) => t + state.npcs[id][s], 0) / nIds.length;
    ind.trust = clampRound(ind.trust + (avg('trust') - ind.trust) * 0.25);
    ind.motivation = clampRound(ind.motivation + (avg('motivation') - ind.motivation) * 0.25);
    ind.workload = clampRound(ind.workload + (avg('workload') - ind.workload) * 0.25);
  }
  if (ind.workload > 75) {
    ind.motivation = clampRound(ind.motivation - 3);
    ind.quality = clampRound(ind.quality - 2);
    notes.push('Charge de travail élevée : la motivation et la qualité s’érodent.');
  }
  if (ind.motivation < 35) {
    ind.productivity = clampRound(ind.productivity - 3);
    notes.push('Motivation basse : la productivité baisse.');
  }
  if (ind.trust < 35) {
    ind.cohesion = clampRound(ind.cohesion - 2);
    notes.push('Confiance fragile : la cohésion d’équipe se dégrade.');
  }
  if (ind.quality < 40) {
    ind.customerSatisfaction = clampRound(ind.customerSatisfaction - 2);
    notes.push('Qualité insuffisante : la satisfaction client recule.');
  }
  return notes;
}
