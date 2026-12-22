import type { Debrief, Ending, GameState, Mission, SkillKey, LogEntry, Effect } from './types';
import type { Content } from './content-types';
import { evaluate } from './conditions';
import { INDICATOR_LABELS } from './indicators';
import { SKILL_LABELS } from './career';

function negativeSummary(e: Effect): string {
  const bits: string[] = [];
  for (const [k, v] of Object.entries(e.ind ?? {})) if ((v ?? 0) !== 0) bits.push(`${INDICATOR_LABELS[k as keyof typeof INDICATOR_LABELS]} ${(v as number) > 0 ? '+' : ''}${v}`);
  return bits.join(', ');
}

export function buildDebrief(state: GameState, mission: Mission, content: Content, ending: Ending, pct: number): Debrief {
  const run = state.run!;
  const decisions: string[] = [];
  for (const a of mission.actions) if (run.done.includes(a.id)) decisions.push(a.label);
  for (const l of run.log) if (l.kind === 'dialogue' && l.detail !== undefined && l.text) decisions.push(`Dans la conversation : « ${l.text} »`);

  const ignoredInfos = Object.entries(mission.infos)
    .filter(([id, i]) => i.key && !run.infos.includes(id))
    .map(([, i]) => ({ label: i.label, text: i.text }));

  const consequences: LogEntry[] = run.log.filter((l) => (l.kind === 'action' || l.kind === 'dialogue' || l.kind === 'event' || l.kind === 'system')
    && (l.deltas && Object.keys(l.deltas).length || l.npcDeltas && Object.keys(l.npcDeltas).length || l.kind === 'event' || l.kind === 'system'));
  for (const d of state.delayed.filter((x) => x.source === mission.id)) {
    const s = negativeSummary(d.effect);
    consequences.push({ kind: 'delayed', text: `${d.label}${s ? ` (${s})` : ''}`, detail: `Attendu dans ${Math.max(1, d.dueDay - state.day)} jour(s) de jeu.` });
  }

  const skills = (Object.entries(run.mobilised) as [SkillKey, number][])
    .map(([skill, count]) => ({ skill, count })).sort((a, b) => b.count - a.count);

  const longTermRisks: string[] = [];
  for (const d of state.delayed.filter((x) => x.source === mission.id)) {
    const hasNeg = Object.values(d.effect.ind ?? {}).some((v) => (v ?? 0) < 0) || Object.values(d.effect.npc ?? {}).some((n) => Object.values(n).some((v) => (v ?? 0) < 0));
    if (hasNeg) longTermRisks.push(d.label);
  }
  for (const p of state.promises.filter((x) => x.status === 'pending')) {
    longTermRisks.push(`Promesse à tenir envers ${content.npcs[p.npc]?.name ?? p.npc} : « ${p.text} » (avant le jour ${p.dueDay}).`);
  }
  for (const k of Object.keys(state.indicators) as (keyof typeof INDICATOR_LABELS)[]) {
    const v = state.indicators[k];
    if (k === 'workload' ? v > 75 : v < 35) longTermRisks.push(`${INDICATOR_LABELS[k]} fragile (${v}/100).`);
  }
  for (const [id, n] of Object.entries(state.npcs)) {
    if (mission.npcs.includes(id) && n.trust < 35) longTermRisks.push(`Confiance de ${content.npcs[id]?.name ?? id} très basse (${n.trust}/100).`);
  }

  const recommendations: Debrief['recommendations'] = [];
  const seen = new Set<string>();
  const addRes = (id: string, text: string) => {
    const r = content.resources[id];
    if (!r || seen.has(id)) return;
    seen.add(id);
    recommendations.push({ text: `${text} : « ${r.title} ».`, resourceId: id, toolId: r.toolId });
  };
  const weak = (Object.keys(SKILL_LABELS) as SkillKey[]).filter((k) => !(run.mobilised[k]) && mission.actions.some((a) => a.tags?.includes(k)));
  for (const k of weak) {
    const res = Object.values(content.resources).find((r) => r.skills?.includes(k));
    if (res) addRes(res.id, `Compétence peu mobilisée (${SKILL_LABELS[k]}) — à approfondir`);
  }
  for (const id of mission.resources) addRes(id, 'Ressource associée à cette mission');
  if (pct < 65) recommendations.push({ text: 'Rejouez la mission en testant une autre stratégie : comparez les conséquences.' });

  const notes = mission.debriefNotes.filter((n) => evaluate(n.if, state, run)).map((n) => n.text);
  return {
    summary: `${ending.title} — ${ending.text}`, decisions, ignoredInfos, consequences,
    skills, alternatives: mission.alternatives, longTermRisks, recommendations, notes,
  };
}
