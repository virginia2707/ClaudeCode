import type { Content } from '../engine/content-types';
import type { GameState, SkillKey, ToolId } from '../engine/types';
import { SKILL_KEYS } from '../engine/types';
import { SKILL_LABELS } from '../engine/career';
import { IMPLEMENTED_TOOLS } from '../engine/tools';

/**
 * Coach virtuel. Deux fournisseurs :
 *  - RuleBasedCoach : 100 % hors ligne, sans coût, déterministe (mode par défaut du MVP).
 *  - RemoteCoach : appelle VOTRE serveur (jamais une clé API embarquée dans l'app). Non branché dans le MVP.
 * Quel que soit le fournisseur, la réponse est validée : elle ne peut ni modifier un score,
 * ni donner une récompense, ni changer un droit d'accès. Seul le moteur applique des effets.
 */
export type CoachIntent = 'explain_last' | 'recommend' | 'weakness' | 'tools';

export interface CoachSuggestion { kind: 'mission' | 'tool' | 'resource'; id: string; reason: string }
export interface CoachReply { message: string; suggestions: CoachSuggestion[]; difficulty?: 'easier' | 'same' | 'harder' }

export interface CoachProvider { reply(intent: CoachIntent, state: GameState, content: Content): Promise<CoachReply> }

export function weakestSkills(state: GameState, n = 2): SkillKey[] {
  return [...SKILL_KEYS].sort((a, b) => state.skills[a] - state.skills[b]).slice(0, n);
}

export function recommendMission(state: GameState, content: Content): string | undefined {
  const open = content.missionOrder.filter((id) => content.missions[id].minGrade <= state.grade);
  const todo = open.find((id) => !state.completed[id]);
  if (todo) return todo;
  const worst = open.slice().sort((a, b) => (state.completed[a]?.best ?? 0) - (state.completed[b]?.best ?? 0))[0];
  return worst;
}

export class RuleBasedCoach implements CoachProvider {
  async reply(intent: CoachIntent, state: GameState, content: Content): Promise<CoachReply> {
    const last = state.history[state.history.length - 1];
    if (intent === 'explain_last') {
      if (!last) return { message: 'Vous n’avez pas encore terminé de mission. Lancez-en une : je vous aiderai à lire les conséquences de vos décisions.', suggestions: [] };
      const m = content.missions[last.missionId];
      const bits: string[] = [`Mission « ${m.title} » : ${last.scorePct} % (${last.stars} étoile${last.stars > 1 ? 's' : ''}).`];
      if (last.debrief.ignoredInfos.length) bits.push(`Vous êtes passé à côté de ${last.debrief.ignoredInfos.length} information(s) clé(s) : ${last.debrief.ignoredInfos.map((i) => i.label).join(', ')}.`);
      if (last.debrief.longTermRisks.length) bits.push(`Point de vigilance : ${last.debrief.longTermRisks[0]}`);
      bits.push('Question pour réfléchir : quelle information auriez-vous voulu avoir avant de décider ?');
      return { message: bits.join(' '), suggestions: last.debrief.recommendations.filter((r) => r.resourceId).slice(0, 2).map((r) => ({ kind: 'resource' as const, id: r.resourceId as string, reason: r.text })), difficulty: last.scorePct >= 85 ? 'harder' : last.scorePct < 40 ? 'easier' : 'same' };
    }
    if (intent === 'weakness') {
      const w = weakestSkills(state);
      const res = Object.values(content.resources).filter((r) => r.skills?.some((s) => w.includes(s))).slice(0, 2);
      return { message: `Vos compétences les moins travaillées dans le simulateur : ${w.map((k) => SKILL_LABELS[k]).join(' et ')}. (Résultats du jeu, pas une évaluation officielle.)`, suggestions: res.map((r) => ({ kind: 'resource' as const, id: r.id, reason: r.summary })) };
    }
    if (intent === 'tools') {
      const unused = IMPLEMENTED_TOOLS.filter((t) => !state.toolsUsed[t]);
      return { message: unused.length ? `Vous n’avez pas encore utilisé : ${unused.join(', ')}. Ils améliorent nettement vos résultats en mission.` : 'Vous avez essayé tous les outils disponibles. Essayez de les combiner.', suggestions: unused.slice(0, 2).map((t) => ({ kind: 'tool' as const, id: t as ToolId, reason: 'Outil non utilisé' })) };
    }
    const id = recommendMission(state, content);
    if (!id) return { message: 'Aucune mission disponible pour le moment.', suggestions: [] };
    const m = content.missions[id];
    const replay = !!state.completed[id];
    return { message: replay ? `Pour progresser, rejouez « ${m.title} » avec une autre stratégie : comparez les conséquences.` : `Prochaine mission conseillée : « ${m.title} ».`, suggestions: [{ kind: 'mission', id, reason: replay ? 'Meilleure marge de progression' : 'Suite logique de votre carrière' }] };
  }
}

/** Valide et assainit une réponse de service externe. Retourne null si elle est inexploitable. */
export function validateCoachReply(raw: unknown, content: Content): CoachReply | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.message !== 'string' || !r.message.trim()) return null;
  const suggestions: CoachSuggestion[] = [];
  if (Array.isArray(r.suggestions)) {
    for (const s of r.suggestions.slice(0, 5)) {
      if (!s || typeof s !== 'object') continue;
      const { kind, id, reason } = s as Record<string, unknown>;
      if (typeof id !== 'string' || typeof reason !== 'string') continue;
      if (kind === 'mission' && content.missions[id]) suggestions.push({ kind, id, reason: reason.slice(0, 200) });
      else if (kind === 'resource' && content.resources[id]) suggestions.push({ kind, id, reason: reason.slice(0, 200) });
      else if (kind === 'tool' && (IMPLEMENTED_TOOLS as readonly string[]).includes(id)) suggestions.push({ kind, id, reason: reason.slice(0, 200) });
    }
  }
  const difficulty = r.difficulty === 'easier' || r.difficulty === 'same' || r.difficulty === 'harder' ? r.difficulty : undefined;
  // tout autre champ (score, xp, premium, effect…) est volontairement ignoré
  return { message: r.message.slice(0, 1200), suggestions, difficulty };
}

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export class RemoteCoach implements CoachProvider {
  constructor(private endpoint: string, private fetchImpl: FetchLike, private fallback: CoachProvider = new RuleBasedCoach()) {}
  async reply(intent: CoachIntent, state: GameState, content: Content): Promise<CoachReply> {
    try {
      // contexte minimal et anonyme : aucune donnée d'identité
      const body = JSON.stringify({ intent, grade: state.grade, skills: state.skills, last: state.history[state.history.length - 1]?.missionId ?? null });
      const res = await this.fetchImpl(this.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      if (!res.ok) throw new Error('http');
      const valid = validateCoachReply(await res.json(), content);
      if (valid) return valid;
    } catch { /* repli hors ligne */ }
    return this.fallback.reply(intent, state, content);
  }
}
