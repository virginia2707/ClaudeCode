import type { AssignSpec, AssignTask, Effect, GameState, NpcDef } from './types';

export interface AssignResult { effect: Effect; points: number; lines: string[]; extraTime: number }

/** Compétence nécessaire selon la difficulté de la tâche. */
export const needFor = (d: AssignTask['difficulty']) => (d === 1 ? 35 : d === 2 ? 55 : 75);

export interface Skillbook { [npcId: string]: NpcDef['skills'] }

/**
 * Répartition de tâches (alternative au glisser-déposer : sélection tâche -> personne).
 * Entièrement déterministe : dépend des compétences et de la charge courante des collaborateurs.
 */
export function resolveAssignment(
  spec: AssignSpec, assignment: Record<string, string>, state: GameState, skills: Skillbook,
): AssignResult {
  const lines: string[] = [];
  let points = 0;
  let extraTime = 0;
  const npc: NonNullable<Effect['npc']> = {};
  const ind: NonNullable<Effect['ind']> = { productivity: 0, quality: 0, finance: 0, customerSatisfaction: 0, compliance: 0 };
  const loadBy: Record<string, number> = {};
  const memory: NonNullable<Effect['memory']> = [];

  for (const t of spec.tasks) {
    const who = assignment[t.id];
    if (!who) {
      if (t.critical) {
        points -= 3; ind.customerSatisfaction! -= 4; ind.finance! -= 3; ind.compliance! -= 2;
        lines.push(`« ${t.label} » (critique) n’a été confiée à personne : risque direct pour le résultat.`);
      } else {
        points -= 1;
        lines.push(`« ${t.label} » reste non attribuée.`);
      }
      continue;
    }
    loadBy[who] = (loadBy[who] ?? 0) + t.load;
    if (who === 'player') {
      extraTime += t.load;
      ind.quality! += 1;
      lines.push(`Vous prenez « ${t.label} » : fiable, mais cela consomme votre temps (${t.load}).`);
      points += t.difficulty === 3 ? 1 : 0;
      continue;
    }
    const sk = skills[who]?.[t.skill] ?? 40;
    const margin = sk - needFor(t.difficulty);
    const cur = (npc[who] ??= {});
    if (margin >= 10) {
      points += 2; ind.quality! += 2; ind.productivity! += 2;
      cur.motivation = (cur.motivation ?? 0) + 3; cur.trust = (cur.trust ?? 0) + 2;
      lines.push(`« ${t.label} » → ${who} : excellent rapprochement entre compétence et tâche.`);
    } else if (margin > -15) {
      points += 1; ind.productivity! += 1;
      lines.push(`« ${t.label} » → ${who} : faisable, avec un point d’étape à prévoir.`);
    } else {
      points -= 2; ind.quality! -= 3;
      cur.motivation = (cur.motivation ?? 0) - 4; cur.satisfaction = (cur.satisfaction ?? 0) - 3;
      lines.push(`« ${t.label} » → ${who} : tâche trop exigeante pour son niveau actuel, risque d’échec ou de stress.`);
      memory.push({ npc: who, text: `Tâche « ${t.label} » confiée sans accompagnement alors qu’elle dépassait son niveau.`, valence: -1 });
    }
  }

  let overload = false;
  for (const who of Object.keys(loadBy)) {
    if (who === 'player') continue;
    const n = state.npcs[who];
    if (!n) continue;
    const add = loadBy[who] * 7;
    const cur = (npc[who] ??= {});
    cur.workload = (cur.workload ?? 0) + add;
    if (n.workload + add > 85) {
      overload = true;
      cur.motivation = (cur.motivation ?? 0) - 6; cur.satisfaction = (cur.satisfaction ?? 0) - 4;
      lines.push(`${who} est en surcharge (${Math.min(100, n.workload + add)}/100) : arbitrer ou réduire sa charge.`);
      memory.push({ npc: who, text: 'Surchargé par une répartition déséquilibrée.', valence: -1 });
      points -= 2;
    }
  }
  if (!overload && Object.keys(loadBy).length > 0) { points += 2; lines.push('Charge équilibrée entre les collaborateurs.'); }
  return { effect: { ind, npc, memory, points }, points, lines, extraTime };
}
