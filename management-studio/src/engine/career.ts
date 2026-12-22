import { SKILL_KEYS, type GameState, type SkillKey } from './types';

export interface GradeDef {
  id: number; name: string; xp: number; skillsCount: number; skillLevel: number; contentReady: boolean;
  unlocks: string;
}

export const GRADES: GradeDef[] = [
  { id: 0, name: 'Manager trainee', xp: 0, skillsCount: 0, skillLevel: 0, contentReady: true, unlocks: 'Première équipe, missions d’introduction.' },
  { id: 1, name: 'Team Leader', xp: 230, skillsCount: 3, skillLevel: 25, contentReady: true, unlocks: 'Décisions difficiles, feedbacks, conflits.' },
  { id: 2, name: 'Junior Manager', xp: 650, skillsCount: 5, skillLevel: 25, contentReady: true, unlocks: 'Délégation, pilotage, présentation à la direction.' },
  { id: 3, name: 'Manager', xp: 1300, skillsCount: 6, skillLevel: 45, contentReady: false, unlocks: 'Plusieurs équipes (contenu à venir).' },
  { id: 4, name: 'Senior Manager', xp: 2100, skillsCount: 7, skillLevel: 50, contentReady: false, unlocks: 'À venir.' },
  { id: 5, name: 'Responsable de département', xp: 3000, skillsCount: 7, skillLevel: 55, contentReady: false, unlocks: 'À venir.' },
  { id: 6, name: 'Directeur opérationnel', xp: 4200, skillsCount: 8, skillLevel: 60, contentReady: false, unlocks: 'À venir.' },
  { id: 7, name: 'Directeur général', xp: 5600, skillsCount: 8, skillLevel: 65, contentReady: false, unlocks: 'À venir.' },
  { id: 8, name: 'CEO', xp: 7200, skillsCount: 9, skillLevel: 70, contentReady: false, unlocks: 'À venir.' },
  { id: 9, name: 'Master Leader', xp: 9000, skillsCount: 10, skillLevel: 75, contentReady: false, unlocks: 'À venir.' },
];

export const SKILL_LABELS: Record<SkillKey, string> = {
  leadership: 'Leadership', communication: 'Communication', delegation: 'Délégation',
  organisation: 'Organisation', conflict: 'Gestion des conflits', emotional: 'Intelligence émotionnelle',
  negotiation: 'Négociation', decision: 'Prise de décision', strategy: 'Management stratégique',
  performance: 'Gestion de la performance',
};

export function skillsAtLevel(state: Pick<GameState, 'skills'>, level: number): number {
  return SKILL_KEYS.filter((k) => state.skills[k] >= level).length;
}

export function meetsGrade(state: GameState, g: GradeDef): boolean {
  return g.contentReady && state.xp >= g.xp && skillsAtLevel(state, g.skillLevel) >= g.skillsCount;
}

/** La promotion exige XP *et* maîtrise de plusieurs compétences, pas seulement le nombre de missions. */
export function checkPromotion(state: GameState): number | undefined {
  let promoted: number | undefined;
  while (state.grade + 1 < GRADES.length && meetsGrade(state, GRADES[state.grade + 1])) {
    state.grade += 1;
    promoted = state.grade;
  }
  return promoted;
}

export function xpForScore(difficulty: number, scorePct: number): number {
  return Math.round(50 * difficulty * (0.3 + 0.9 * (scorePct / 100)));
}

export function starsFor(scorePct: number): 0 | 1 | 2 | 3 {
  return scorePct >= 85 ? 3 : scorePct >= 65 ? 2 : scorePct >= 40 ? 1 : 0;
}

export interface BadgeDef { id: string; name: string; description: string; test: (s: GameState) => boolean }

export const BADGES: BadgeDef[] = [
  { id: 'first_day', name: 'Premier jour', description: 'Terminer une première mission.', test: (s) => Object.keys(s.completed).length >= 1 },
  { id: 'three_stars', name: 'Trois étoiles', description: 'Obtenir 3 étoiles sur une mission.', test: (s) => Object.values(s.completed).some((c) => c.stars === 3) },
  { id: 'promise_keeper', name: 'Parole tenue', description: 'Tenir une promesse faite à un collaborateur.', test: (s) => s.promises.some((p) => p.status === 'kept') },
  { id: 'trusted', name: 'Manager de confiance', description: 'Atteindre 75 de confiance d’équipe.', test: (s) => s.indicators.trust >= 75 },
  { id: 'explorer', name: 'Stratège', description: 'Terminer 5 missions.', test: (s) => Object.keys(s.completed).length >= 5 },
  { id: 'toolsmith', name: 'Boîte à outils', description: 'Utiliser 3 outils différents en mission.', test: (s) => Object.keys(s.toolsUsed).length >= 3 },
  { id: 'replayer', name: 'Apprendre en rejouant', description: 'Rejouer une mission pour améliorer son score.', test: (s) => Object.values(s.completed).some((c) => c.plays >= 2) },
  { id: 'team_leader', name: 'Team Leader', description: 'Être promu Team Leader.', test: (s) => s.grade >= 1 },
  { id: 'junior_manager', name: 'Junior Manager', description: 'Être promu Junior Manager.', test: (s) => s.grade >= 2 },
];

export function awardBadges(state: GameState): string[] {
  const fresh: string[] = [];
  for (const b of BADGES) {
    if (!state.badges.includes(b.id) && b.test(state)) { state.badges.push(b.id); fresh.push(b.id); }
  }
  return fresh;
}
