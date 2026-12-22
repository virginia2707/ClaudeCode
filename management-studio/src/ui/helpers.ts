import type { Content } from '../engine/content-types';
import type { GameState, Mission, RoomId } from '../engine/types';
import { actionAvailability } from '../engine/game';
import type { Look } from './avatar';

export const ROOM_META: Record<RoomId, { label: string; blurb: string; color: string }> = {
  office: { label: 'Bureau du manager', blurb: 'Objectifs, emails, indicateurs, dossiers, décisions en attente.', color: '#7C3AED' },
  openspace: { label: 'Open space', blurb: 'Observer l’équipe, converser, repérer les difficultés.', color: '#14B8A6' },
  meeting: { label: 'Salle de réunion', blurb: 'Animer une réunion, négocier, traiter un conflit collectif.', color: '#F5B942' },
  hr: { label: 'Ressources humaines', blurb: 'Entretiens, intégration, formation, développement.', color: '#EC4899' },
  break: { label: 'Salle de pause', blurb: 'Interactions informelles et cohésion.', color: '#0EA5E9' },
  direction: { label: 'Bureau de direction', blurb: 'Résultats, budget, nouvelles responsabilités.', color: '#F97316' },
  training: { label: 'Centre de formation', blurb: 'Outils, connaissances, exercices, coach virtuel.', color: '#22C55E' },
};

export const GENERIC_LOOK: Look = { skin: '#D9B08C', hair: 'short', hairColor: '#2B2B2B', outfit: '#64748B', accessory: 'none' };

export function speakerName(id: string, content: Content, playerName: string): string {
  if (id === 'player') return playerName || 'Vous';
  if (id === 'narrator') return '';
  if (id === 'direction') return 'Hélène Garnier — Direction';
  if (id === 'client') return 'Client';
  return content.npcs[id]?.name ?? id;
}
export function speakerLook(id: string, content: Content, state: GameState): Look {
  if (id === 'player') return state.profile.avatar;
  if (id === 'direction') return { skin: '#C8A07E', hair: 'bun', hairColor: '#4B5563', outfit: '#111827', accessory: 'glasses' };
  return content.npcs[id]?.look ?? GENERIC_LOOK;
}

export function roomActions(state: GameState, mission: Mission, room: RoomId) {
  return mission.actions.filter((a) => a.room === room && !a.email).map((a) => ({ action: a, av: actionAvailability(state, mission, a) }));
}

/** Où se trouve chaque collaborateur : là où la mission leur donne une interaction, sinon lieu par défaut. */
const DEFAULT_ROOM: Record<string, RoomId> = { emma: 'openspace', lucas: 'openspace', sofia: 'break', karim: 'openspace', chloe: 'openspace', theo: 'meeting' };
export function npcRoom(id: string, mission?: Mission): RoomId {
  const a = mission?.actions.find((x) => x.npc === id && !x.email);
  return a?.room ?? DEFAULT_ROOM[id] ?? 'openspace';
}
