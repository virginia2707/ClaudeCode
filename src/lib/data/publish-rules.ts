// Règles de publication — fonction pure, sans accès base ni « server-only ».
//
// Publier engage le formateur : des apprenants vont jouer la mission. Ces
// règles refusent ce qui casserait le parcours (étape manquante, branchement
// vers une étape inexistante) ou rendrait l'évaluation impossible (livrable
// sans critère). Elles disent où corriger.

export type PublicationIssue = {
  code: string;
  message: string;
  /** Ancre de la page mission où corriger. */
  anchor?: string;
};

/** Forme minimale attendue : la requête Prisma en fournit davantage. */
export type MissionToValidate = {
  scenario: { briefing: string } | null;
  learnerRole: { title: string } | null;
  skills: unknown[];
  steps: {
    id: string;
    title: string;
    isOptional: boolean;
    isLocked: boolean;
    deliverables: { title: string; criteria: unknown[] }[];
    decisions: {
      title: string;
      options: {
        label: string;
        outcome: { nextStepId: string | null; unlockStepId: string | null } | null;
      }[];
    }[];
  }[];
};

export function validateMissionForPublication(mission: MissionToValidate): PublicationIssue[] {
  const issues: PublicationIssue[] = [];

  if (!mission.scenario?.briefing?.trim()) {
    issues.push({ code: "MISSING_BRIEFING", message: "Le briefing présenté à l'apprenant est vide.", anchor: "section-briefing" });
  }
  if (!mission.learnerRole?.title?.trim()) {
    issues.push({ code: "MISSING_ROLE", message: "Aucun rôle n'est attribué à l'apprenant.", anchor: "section-role" });
  }
  if (mission.steps.length === 0) {
    issues.push({ code: "NO_STEP", message: "La mission ne contient aucune étape.", anchor: "section-etapes" });
  }
  if (mission.skills.length === 0) {
    issues.push({ code: "NO_SKILL", message: "Aucune compétence n'est déclarée : le bilan de l'apprenant serait vide.", anchor: "section-competences" });
  }

  // Toutes les étapes ne peuvent pas être facultatives ou verrouillées :
  // l'apprenant n'aurait rien à faire en entrant dans la mission.
  const playable = mission.steps.filter((s) => !s.isOptional && !s.isLocked);
  if (mission.steps.length > 0 && playable.length === 0) {
    issues.push({ code: "NO_PLAYABLE_STEP", message: "Toutes les étapes sont facultatives ou verrouillées : la mission ne démarrerait jamais.", anchor: "section-etapes" });
  }

  const stepIds = new Set(mission.steps.map((s) => s.id));
  for (const step of mission.steps) {
    const label = `Étape « ${step.title} »`;

    for (const deliverable of step.deliverables) {
      if (deliverable.criteria.length === 0) {
        issues.push({
          code: "DELIVERABLE_WITHOUT_CRITERIA",
          message: `${label} : le livrable « ${deliverable.title} » n'a aucun critère d'évaluation.`,
          anchor: "section-etapes",
        });
      }
    }

    for (const decision of step.decisions) {
      if (decision.options.length < 2) {
        issues.push({ code: "DECISION_TOO_FEW_OPTIONS", message: `${label} : la décision « ${decision.title} » a moins de deux options.`, anchor: "section-etapes" });
      }
      for (const option of decision.options) {
        if (!option.outcome) {
          issues.push({ code: "OPTION_WITHOUT_OUTCOME", message: `${label} : l'option « ${option.label} » n'a aucune conséquence.`, anchor: "section-etapes" });
          continue;
        }
        // Un branchement vers une étape supprimée enverrait l'apprenant dans le vide.
        for (const [field, target] of [
          ["étape suivante", option.outcome.nextStepId],
          ["étape débloquée", option.outcome.unlockStepId],
        ] as const) {
          if (target && !stepIds.has(target)) {
            issues.push({
              code: "BROKEN_BRANCH",
              message: `${label} : l'option « ${option.label} » renvoie vers une ${field} qui n'existe plus.`,
              anchor: "section-etapes",
            });
          }
        }
      }
    }
  }

  return issues;
}
