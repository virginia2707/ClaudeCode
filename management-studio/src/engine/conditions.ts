import type { Condition, GameState, MissionRun, Op } from './types';

export function cmp(a: number, op: Op, b: number): boolean {
  switch (op) {
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
    case '==': return a === b;
    case '!=': return a !== b;
  }
}

export function hasFlag(state: GameState, run: MissionRun | undefined, flag: string): boolean {
  if (flag.startsWith('g:')) return state.flags.includes(flag);
  return !!run && run.flags.includes(flag);
}

/** Évalue une condition JSON dans le contexte d'une partie et d'une mission en cours. */
export function evaluate(c: Condition | undefined, state: GameState, run?: MissionRun): boolean {
  if (!c) return true;
  const r = run ?? state.run;
  if ('flag' in c) return hasFlag(state, r, c.flag);
  if ('info' in c) return !!r && r.infos.includes(c.info);
  if ('done' in c) return !!r && r.done.includes(c.done);
  if ('not' in c) return !evaluate(c.not, state, r);
  if ('all' in c) return c.all.every((x) => evaluate(x, state, r));
  if ('any' in c) return c.any.some((x) => evaluate(x, state, r));
  if ('ind' in c) return cmp(state.indicators[c.ind], c.op, c.value);
  if ('npc' in c) {
    const n = state.npcs[c.npc];
    return !!n && cmp(n[c.stat], c.op, c.value);
  }
  if ('rel' in c) {
    const n = state.npcs[c.rel[0]];
    return !!n && cmp(n.relations[c.rel[1]] ?? 0, c.op, c.value);
  }
  if ('time' in c) return !!r && cmp(r.timeLeft, c.time, c.value);
  if ('points' in c) return !!r && cmp(r.points, c.points, c.value);
  if ('promise' in c) return state.promises.some((p) => p.id === c.promise && p.status === c.status);
  if ('completed' in c) return !!state.completed[c.completed];
  return false;
}
