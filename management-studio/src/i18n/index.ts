/**
 * Internationalisation de l'interface. Le français est complet ; l'anglais, l'espagnol et l'italien
 * sont préparés (l'ossature est là, les traductions restent à compléter : repli automatique sur le français).
 * Le contenu narratif (missions) est localisable séparément : src/content/missions/<locale>/ (voir docs).
 */
export type Locale = 'fr' | 'en' | 'es' | 'it';

const fr: Record<string, string> = {
  'app.name': 'Management Studio', 'app.subtitle': 'The Leadership Simulator', 'app.brand': 'Vibizlab',
  'app.slogan': 'Devenez le manager que vous aimeriez avoir.', 'app.tagline': 'Play. Lead. Grow.',
  'nav.back': 'Retour', 'nav.map': 'Carte', 'nav.continue': 'Continuer', 'nav.close': 'Fermer', 'nav.start': 'Commencer',
  'splash.new': 'Nouvelle carrière', 'splash.continue': 'Reprendre la carrière', 'splash.saves': 'Sauvegardes', 'splash.settings': 'Paramètres',
  'rooms.office': 'Bureau du manager', 'rooms.openspace': 'Open space', 'rooms.meeting': 'Salle de réunion', 'rooms.hr': 'Ressources humaines',
  'rooms.break': 'Salle de pause', 'rooms.direction': 'Bureau de direction', 'rooms.training': 'Centre de formation',
  'menu.mail': 'Messagerie', 'menu.team': 'Équipe', 'menu.planner': 'Planning', 'menu.missions': 'Missions', 'menu.skills': 'Compétences',
  'menu.toolbox': 'Boîte à outils', 'menu.coach': 'Coach', 'menu.shop': 'Boutique', 'menu.settings': 'Paramètres', 'menu.saves': 'Sauvegardes',
  'day.finish': 'Terminer la journée', 'day.time': 'Temps restant', 'day.day': 'Jour',
  'disc.indicators': 'Indicateurs fictifs du jeu (0 à 100), non validés scientifiquement.',
  'disc.skills': 'Résultats obtenus dans le simulateur : ce n’est ni une certification officielle ni une évaluation psychométrique.',
  'disc.advice': 'Management Studio est un outil pédagogique : il ne remplace ni un conseil juridique, ni médical, ni RH spécialisé. Le droit du travail varie selon les pays.',
  'settings.title': 'Paramètres', 'settings.theme': 'Thème', 'settings.sound': 'Effets sonores', 'settings.motion': 'Réduire les animations', 'settings.textsize': 'Taille du texte',
  'settings.language': 'Langue', 'settings.delete': 'Supprimer toutes mes données',
};
const en: Record<string, string> = {
  'app.slogan': 'Become the manager you would like to have.', 'nav.back': 'Back', 'nav.continue': 'Continue', 'nav.close': 'Close', 'nav.start': 'Start',
  'splash.new': 'New career', 'splash.continue': 'Resume career', 'splash.saves': 'Saves', 'splash.settings': 'Settings',
  'rooms.office': 'Manager’s office', 'rooms.openspace': 'Open space', 'rooms.meeting': 'Meeting room', 'rooms.hr': 'Human resources',
  'rooms.break': 'Break room', 'rooms.direction': 'Executive office', 'rooms.training': 'Training center',
  'day.finish': 'End the day', 'settings.title': 'Settings',
};
const es: Record<string, string> = { 'nav.back': 'Volver', 'nav.continue': 'Continuar' };
const it: Record<string, string> = { 'nav.back': 'Indietro', 'nav.continue': 'Continua' };

export const DICTIONARIES: Record<Locale, Record<string, string>> = { fr, en, es, it };

let current: Locale = 'fr';
export function setLocale(l: Locale) { current = l; }
export function getLocale(): Locale { return current; }

export function t(key: string, params?: Record<string, string | number>): string {
  let s = DICTIONARIES[current][key] ?? DICTIONARIES.fr[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Part de clés traduites par langue (pour suivre l'avancement des traductions). */
export function coverage(): Record<Locale, number> {
  const total = Object.keys(fr).length;
  return Object.fromEntries((Object.keys(DICTIONARIES) as Locale[]).map((l) => [l, Math.round((Object.keys(DICTIONARIES[l]).filter((k) => k in fr).length / total) * 100)])) as Record<Locale, number>;
}
