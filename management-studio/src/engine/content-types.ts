import type { Mission, NpcDef, Resource } from './types';

/** Contenu chargé (indépendant du moteur : JSON). */
export interface Content {
  missions: Record<string, Mission>;
  missionOrder: string[];
  npcs: Record<string, NpcDef>;
  resources: Record<string, Resource>;
}
