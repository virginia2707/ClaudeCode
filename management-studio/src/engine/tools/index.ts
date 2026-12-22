/**
 * Outils managériaux : fonctions pures (évaluation + export texte).
 * Les écrans de la boîte à outils ne font qu'afficher / saisir ; la qualité (0-100)
 * calculée ici est transmise au moteur quand l'outil est utilisé dans une mission.
 */

export interface ToolEval { quality: number; feedback: string[] }

// ------------------------------------------------------------ Eisenhower
export type Quadrant = 'do' | 'plan' | 'delegate' | 'drop';
export interface EisenTask { id: string; label: string; urgent: boolean; important: boolean }
export const quadrantOf = (t: Pick<EisenTask, 'urgent' | 'important'>): Quadrant =>
  t.urgent && t.important ? 'do' : t.important ? 'plan' : t.urgent ? 'delegate' : 'drop';
export const QUADRANT_LABEL: Record<Quadrant, string> = {
  do: 'Faire maintenant', plan: 'Planifier', delegate: 'Déléguer', drop: 'Éliminer / reporter',
};
export function evalEisenhower(tasks: EisenTask[], placed: Record<string, Quadrant | undefined>): ToolEval {
  let ok = 0; const fb: string[] = [];
  for (const t of tasks) {
    const want = quadrantOf(t);
    if (placed[t.id] === want) ok++;
    else fb.push(`« ${t.label} » : attendu « ${QUADRANT_LABEL[want]} »${placed[t.id] ? ` (placé en « ${QUADRANT_LABEL[placed[t.id] as Quadrant]} »)` : ' (non placé)'}.`);
  }
  return { quality: tasks.length ? Math.round((ok / tasks.length) * 100) : 0, feedback: fb };
}

// ------------------------------------------------------------ SMART
export interface SmartInput { specific: string; measurable: string; achievable: string; relevant: string; timebound: string }
export function evalSmart(i: SmartInput): ToolEval {
  const fb: string[] = []; let pts = 0;
  const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
  if (words(i.specific) >= 5) pts++; else fb.push('S — Spécifique : décrivez précisément l’action et le résultat (au moins une phrase).');
  if (/\d/.test(i.measurable)) pts++; else fb.push('M — Mesurable : incluez un chiffre ou un indicateur (ex. 95 %, 10 dossiers).');
  if (words(i.achievable) >= 4) pts++; else fb.push('A — Atteignable : justifiez avec les ressources / compétences disponibles.');
  if (words(i.relevant) >= 4) pts++; else fb.push('R — Réaliste / pertinent : reliez l’objectif à un enjeu de l’équipe.');
  if (/(\d{1,2}[\/.\-]\d{1,2}|\d{4}|lundi|mardi|mercredi|jeudi|vendredi|semaine|mois|jour|trimestre|avant le|d['’]ici)/i.test(i.timebound)) pts++;
  else fb.push('T — Temporel : indiquez une échéance (date, « vendredi », « d’ici 2 semaines »).');
  return { quality: pts * 20, feedback: fb };
}
export const smartExport = (i: SmartInput) =>
  `OBJECTIF SMART\nS : ${i.specific}\nM : ${i.measurable}\nA : ${i.achievable}\nR : ${i.relevant}\nT : ${i.timebound}`;

// ------------------------------------------------------------ RACI
export type Raci = 'R' | 'A' | 'C' | 'I' | '';
export interface RaciInput { tasks: string[]; people: string[]; grid: Raci[][] }
export function evalRaci(i: RaciInput): ToolEval {
  const fb: string[] = []; let good = 0;
  i.tasks.forEach((t, r) => {
    const row = i.grid[r] ?? [];
    const a = row.filter((x) => x === 'A').length;
    const rr = row.filter((x) => x === 'R').length;
    if (a === 1 && rr >= 1) good++;
    else {
      if (a !== 1) fb.push(`« ${t} » : il faut exactement un seul « A » (responsable final), actuellement ${a}.`);
      if (rr < 1) fb.push(`« ${t} » : au moins un « R » (réalisateur) est nécessaire.`);
    }
  });
  return { quality: i.tasks.length ? Math.round((good / i.tasks.length) * 100) : 0, feedback: fb };
}
export function raciExport(i: RaciInput): string {
  const head = ['Tâche', ...i.people].join(' | ');
  const rows = i.tasks.map((t, r) => [t, ...i.people.map((_, c) => i.grid[r]?.[c] || '·')].join(' | '));
  return `MATRICE RACI\n${head}\n${rows.join('\n')}`;
}

// ------------------------------------------------------------ SBI / DESC
export interface SbiInput { situation: string; behavior: string; impact: string; next: string }
export function evalSbi(i: SbiInput): ToolEval {
  const fb: string[] = []; let pts = 0;
  const w = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
  if (w(i.situation) >= 4) pts++; else fb.push('Situation : précisez quand et où (ex. « lors de la réunion de mardi »).');
  const judgement = /(toujours|jamais|paresseux|incompétent|nul|mauvais|agressif|égoïste)/i.test(i.behavior);
  if (w(i.behavior) >= 4 && !judgement) pts++; else fb.push('Comportement : décrivez un fait observable, sans jugement ni généralisation (« toujours », « jamais »).');
  if (w(i.impact) >= 4) pts++; else fb.push('Impact : expliquez l’effet concret sur l’équipe, le client ou le résultat.');
  if (w(i.next) >= 4) pts++; else fb.push('Suite : proposez une demande ou un accord concret pour la prochaine fois.');
  return { quality: pts * 25, feedback: fb };
}
export const sbiExport = (i: SbiInput) =>
  `FEEDBACK SBI\nSituation : ${i.situation}\nComportement : ${i.behavior}\nImpact : ${i.impact}\nSuite : ${i.next}`;

// ------------------------------------------------------------ GROW
export interface GrowInput { goal: string; reality: string; options: string; will: string }
export function evalGrow(i: GrowInput): ToolEval {
  const fb: string[] = []; let pts = 0;
  const w = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
  if (w(i.goal) >= 4) pts++; else fb.push('Goal : formulez ce que la personne veut atteindre, avec ses mots.');
  if (w(i.reality) >= 4) pts++; else fb.push('Reality : explorez la situation actuelle avec des questions ouvertes.');
  if (i.options.split(/\n|;/).filter((x) => x.trim()).length >= 2) pts++; else fb.push('Options : listez au moins deux pistes (une par ligne).');
  if (w(i.will) >= 4) pts++; else fb.push('Will : obtenez un engagement : quoi, quand, avec quel soutien.');
  return { quality: pts * 25, feedback: fb };
}
export const growExport = (i: GrowInput) =>
  `ENTRETIEN GROW\nObjectif : ${i.goal}\nRéalité : ${i.reality}\nOptions :\n${i.options}\nEngagement : ${i.will}`;

export const IMPLEMENTED_TOOLS = ['eisenhower', 'smart', 'raci', 'sbi', 'grow'] as const;
