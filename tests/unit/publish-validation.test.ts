import { describe, expect, it } from "vitest";
import { validateMissionForPublication, type MissionToValidate } from "@/lib/data/publish-rules";

type Step = MissionToValidate["steps"][number];

function step(over: Partial<Step> = {}): Step {
  return {
    id: "step-1",
    title: "Analyser",
    isOptional: false,
    isLocked: false,
    deliverables: [],
    decisions: [],
    tasks: [],
    ...over,
  } as unknown as Step;
}

function mission(over: Partial<MissionToValidate> = {}): MissionToValidate {
  return {
    id: "m1",
    status: "DRAFT",
    scenario: { briefing: "Vous êtes responsable marketing." },
    learnerRole: { title: "Responsable marketing" },
    constraints: [],
    skills: [{ id: "ms1" }],
    steps: [step()],
    ...over,
  } as unknown as MissionToValidate;
}

const codes = (m: MissionToValidate) => validateMissionForPublication(m).map((i) => i.code);

describe("validateMissionForPublication", () => {
  it("accepte une mission complète", () => {
    expect(validateMissionForPublication(mission())).toEqual([]);
  });

  it("exige briefing, rôle, compétence et étape", () => {
    expect(codes(mission({ scenario: null }))).toContain("MISSING_BRIEFING");
    expect(codes(mission({ scenario: { briefing: "   " } as never }))).toContain("MISSING_BRIEFING");
    expect(codes(mission({ learnerRole: null }))).toContain("MISSING_ROLE");
    expect(codes(mission({ skills: [] }))).toContain("NO_SKILL");
    expect(codes(mission({ steps: [] }))).toContain("NO_STEP");
  });

  it("refuse une mission dont aucune étape n'est jouable", () => {
    expect(codes(mission({ steps: [step({ isOptional: true }), step({ id: "s2", isLocked: true })] }))).toContain("NO_PLAYABLE_STEP");
    expect(codes(mission({ steps: [step({ isOptional: true }), step({ id: "s2" })] }))).not.toContain("NO_PLAYABLE_STEP");
  });

  it("refuse un livrable sans critère d'évaluation", () => {
    const withDeliverable = step({ deliverables: [{ title: "Plan", criteria: [] }] as never });
    expect(codes(mission({ steps: [withDeliverable] }))).toContain("DELIVERABLE_WITHOUT_CRITERIA");

    const graded = step({ deliverables: [{ title: "Plan", criteria: [{ id: "c1" }] }] as never });
    expect(codes(mission({ steps: [graded] }))).not.toContain("DELIVERABLE_WITHOUT_CRITERIA");
  });

  it("refuse une décision à moins de deux options ou une option sans conséquence", () => {
    const single = step({ decisions: [{ title: "Budget", options: [{ label: "A", outcome: {} }] }] as never });
    expect(codes(mission({ steps: [single] }))).toContain("DECISION_TOO_FEW_OPTIONS");

    const noOutcome = step({
      decisions: [{ title: "Budget", options: [{ label: "A", outcome: null }, { label: "B", outcome: {} }] }] as never,
    });
    expect(codes(mission({ steps: [noOutcome] }))).toContain("OPTION_WITHOUT_OUTCOME");
  });

  it("refuse un branchement vers une étape qui n'existe plus", () => {
    const branching = step({
      id: "s1",
      decisions: [
        {
          title: "Budget",
          options: [
            { label: "A", outcome: { nextStepId: "supprimee" } },
            { label: "B", outcome: { unlockStepId: "s1" } },
          ],
        },
      ] as never,
    });
    const result = validateMissionForPublication(mission({ steps: [branching] }));
    expect(result.filter((i) => i.code === "BROKEN_BRANCH")).toHaveLength(1);
    expect(result[0].message).toContain("étape suivante");
  });

  it("indique où corriger chaque problème", () => {
    const issues = validateMissionForPublication(mission({ scenario: null, learnerRole: null, steps: [], skills: [] }));
    expect(issues.map((i) => i.anchor)).toEqual(["section-briefing", "section-role", "section-etapes", "section-competences"]);
  });
});
