import { describe, it, expect } from 'vitest';
import { content, newGame, play } from './helpers';
import { cloneState } from '../src/engine/game';
import { INDICATOR_KEYS } from '../src/engine/types';

const missions = content.missionOrder.map((id) => content.missions[id]);

describe.each(missions.map((m) => [m.id, m] as const))('mission %s — parcours scriptés', (_id, m) => {
  it('le meilleur parcours atteint au moins 85 % et le plus faible reste sous 40 %', () => {
    const best = play(prepared(m.id), m, m.walkthroughs!.best);
    const poor = play(prepared(m.id), m, m.walkthroughs!.poor);
    console.log(m.id, 'best', best.scorePct, best.endingId, '| poor', poor.scorePct, poor.endingId);
    expect(best.scorePct).toBeGreaterThanOrEqual(85);
    expect(poor.scorePct).toBeLessThan(40);
    expect(best.endingId).not.toBe(poor.endingId);
  });

  it('garde tous les indicateurs dans [0,100] (entiers)', () => {
    for (const w of [m.walkthroughs!.best, m.walkthroughs!.poor]) {
      const s = prepared(m.id);
      play(s, m, w);
      for (const k of INDICATOR_KEYS) {
        expect(Number.isInteger(s.indicators[k])).toBe(true);
        expect(s.indicators[k]).toBeGreaterThanOrEqual(0);
        expect(s.indicators[k]).toBeLessThanOrEqual(100);
      }
      for (const n of Object.values(s.npcs)) for (const v of [n.trust, n.motivation, n.satisfaction, n.workload]) {
        expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100);
      }
    }
  });

  it('est déterministe (même parcours = même résultat)', () => {
    const a = play(prepared(m.id), m, m.walkthroughs!.best);
    const b = play(prepared(m.id), m, m.walkthroughs!.best);
    expect(a.scorePct).toBe(b.scorePct);
    expect(a.endingId).toBe(b.endingId);
    expect(a.indicatorsAfter).toEqual(b.indicatorsAfter);
  });
});

/** État de carrière avant la mission : on rejoue le meilleur parcours des missions précédentes. */
export function prepared(id: string) {
  const s = newGame();
  for (const pid of content.missionOrder) {
    if (pid === id) break;
    const pm = content.missions[pid];
    s.grade = Math.max(s.grade, pm.minGrade);
    play(s, pm, pm.walkthroughs!.best);
  }
  s.grade = Math.max(s.grade, content.missions[id].minGrade);
  return cloneState(s);
}
