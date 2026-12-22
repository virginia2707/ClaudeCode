import type { ToolId } from '../engine/types';

export interface ToolInfo { id: ToolId; name: string; summary: string; when: string; example: string; ready: boolean }

export const TOOLS: ToolInfo[] = [
  { id: 'eisenhower', name: 'Matrice d’Eisenhower', ready: true, summary: 'Classer les tâches selon leur urgence et leur importance pour décider quoi faire, planifier, déléguer ou éliminer.',
    when: 'Quand tout semble urgent et que vous ne savez pas par où commencer.', example: 'Un incident client bloquant (urgent + important) se traite maintenant ; la préparation d’une revue dans 10 jours (important, non urgent) se planifie.' },
  { id: 'smart', name: 'Objectifs SMART', ready: true, summary: 'Formuler un objectif Spécifique, Mesurable, Atteignable, Réaliste et Temporel.',
    when: 'Pour fixer des objectifs d’équipe ou individuels que l’on peut réellement suivre.', example: 'Au lieu de « améliorer la qualité » : « Réduire le délai moyen de traitement de 6 à 4 jours d’ici le 30 septembre. »' },
  { id: 'raci', name: 'Matrice RACI', ready: true, summary: 'Clarifier qui Réalise, qui Approuve (un seul), qui est Consulté et qui est Informé.',
    when: 'Quand les rôles sont flous ou qu’une tâche « n’appartient à personne ».', example: 'Valider les changements de processus : Emma = A, Karim = R, vous = C, Théo = I.' },
  { id: 'sbi', name: 'Feedback SBI', ready: true, summary: 'Donner un retour factuel : Situation, Comportement, Impact, puis suite à donner.',
    when: 'Pour un retour correctif ou positif précis, sans jugement de la personne.', example: '« Lors de la réunion de jeudi, le chiffrage a été envoyé sans relecture. Le client a perdu confiance. Qu’est-ce qu’on peut mettre en place ? »' },
  { id: 'grow', name: 'Méthode GROW', ready: true, summary: 'Accompagner un collaborateur : Goal, Reality, Options, Will.',
    when: 'Pour un entretien d’accompagnement ou de remotivation.', example: 'Objectif : piloter un chantier. Réalité : peu consulté. Options : référent processus, mentorat. Engagement : point d’étape mercredi.' },
  ...(['desc', 'swot', 'gantt', 'pdca', 'fivewhys', 'kpi', 'actionplan', 'delegationgrid', 'meetingmodel', 'conflictgrid', 'devplan'] as ToolId[]).map((id): ToolInfo => ({
    id, ready: false, name: ({ desc: 'Feedback DESC', swot: 'Analyse SWOT', gantt: 'Diagramme de Gantt', pdca: 'Méthode PDCA', fivewhys: 'Méthode des 5 pourquoi', kpi: 'Tableau de bord KPI', actionplan: 'Plan d’action', delegationgrid: 'Grille de délégation', meetingmodel: 'Modèle de réunion', conflictgrid: 'Grille de résolution de conflits', devplan: 'Plan de développement des compétences' } as Record<string, string>)[id],
    summary: 'Prévu dans une prochaine version.', when: '', example: '',
  })),
];
export const toolInfo = (id: ToolId) => TOOLS.find((t) => t.id === id);
