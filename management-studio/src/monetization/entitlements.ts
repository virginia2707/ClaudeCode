import type { GameState, SectorId } from '../engine/types';
import { SECTORS } from '../engine/text';

/**
 * Droits d'accès freemium. Aucun achat réel n'est branché dans le MVP :
 * `ENFORCE_PAYWALL=false` donne accès à tout le contenu pour les tests.
 * Pour la publication : brancher Google Play Billing (ou RevenueCat) et passer à true.
 */
export const ENFORCE_PAYWALL = false;

export const FREE_MISSIONS = ['m01', 'm02', 'm03', 'm04'];

export const PLANS = [
  { id: 'free', name: 'Gratuit', price: '0 €', features: ['Environnement « Commerce et distribution »', 'Missions d’introduction (monde 1 et début du monde 2)', 'Outils managériaux essentiels', 'Progression de base'] },
  { id: 'premium', name: 'Premium', price: 'Tarif à définir', features: ['Tous les mondes et missions', 'Secteurs professionnels supplémentaires', 'Coach IA avec quota clairement défini', 'Analyses pédagogiques détaillées', 'Ressources exportables', 'Sans publicité'] },
  { id: 'business', name: 'Business (à venir)', price: 'Sur devis', features: ['Organismes de formation, écoles, universités, entreprises', 'Suivi de cohortes', 'Contenus sur mesure'] },
];

export function canPlayMission(state: Pick<GameState, 'premium'>, missionId: string, enforce = ENFORCE_PAYWALL): boolean {
  return !enforce || state.premium || FREE_MISSIONS.includes(missionId);
}
export function canUseSector(state: Pick<GameState, 'premium'>, sector: SectorId, enforce = ENFORCE_PAYWALL): boolean {
  return !enforce || state.premium || !!SECTORS.find((s) => s.id === sector)?.free;
}
