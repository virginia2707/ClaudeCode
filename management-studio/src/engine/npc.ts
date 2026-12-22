import type { GameState, MemoryInput, NpcDef, NpcState, NpcStat, Effect } from './types';
import { clampRound } from './indicators';

export function initialNpcState(def: NpcDef): NpcState {
  return { ...def.base, memory: [], relations: { ...def.relations } };
}

export function addMemory(state: GameState, m: MemoryInput, mission: string): void {
  const n = state.npcs[m.npc];
  if (!n) return;
  n.memory.push({ day: state.day, mission, text: m.text, valence: m.valence });
  if (n.memory.length > 40) n.memory.shift();
}

/** Humeur lisible déduite de l'état courant (jamais de l'apparence, du genre, de l'âge ou de l'origine). */
export function moodOf(n: NpcState): 'happy' | 'neutral' | 'worried' | 'upset' | 'angry' {
  if (n.trust < 25 || n.satisfaction < 20) return 'angry';
  if (n.motivation < 35 || n.satisfaction < 35) return 'upset';
  if (n.workload > 80) return 'worried';
  if (n.trust > 65 && n.motivation > 60) return 'happy';
  return 'neutral';
}

export function npcSummary(n: NpcState): string {
  const mood = moodOf(n);
  const base: Record<string, string> = {
    happy: 'Confiant et engagé.', neutral: 'Attentif, sans signal particulier.',
    worried: 'Sous pression : sa charge est élevée.', upset: 'Démotivé ou insatisfait.',
    angry: 'Très tendu : la confiance est rompue ou presque.',
  };
  return base[mood];
}

export function applyNpcDelta(state: GameState, id: string, d: Partial<Record<NpcStat, number>>): void {
  const n = state.npcs[id];
  if (!n) return;
  for (const k of Object.keys(d) as NpcStat[]) n[k] = clampRound(n[k] + (d[k] ?? 0));
}

export function applyRelDelta(state: GameState, e: NonNullable<Effect['rel']>): void {
  for (const r of e) {
    for (const [x, y] of [[r.a, r.b], [r.b, r.a]] as const) {
      const n = state.npcs[x];
      if (n) n.relations[y] = Math.max(-100, Math.min(100, (n.relations[y] ?? 0) + r.delta));
    }
  }
}

export function averageNpc(state: GameState, stat: NpcStat): number {
  const ids = Object.keys(state.npcs);
  if (!ids.length) return 50;
  return ids.reduce((s, id) => s + state.npcs[id][stat], 0) / ids.length;
}
