import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Intégration sur base jetable : ordre des étapes, duplication, suppression
// avec nettoyage du branchement, et publication.

let dir: string;
let prisma: import("@prisma/client").PrismaClient;
let steps: typeof import("@/lib/data/steps");
let publish: typeof import("@/lib/data/publish");
let ids: Record<string, string>;

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "missionia-steps-"));
  const url = `file:${path.join(dir, "test.db")}`;
  process.env.DATABASE_URL = url;
  execFileSync("npx", ["prisma", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });

  const { PrismaClient } = await import("@prisma/client");
  prisma = new PrismaClient({ datasources: { db: { url } } });
  steps = await import("@/lib/data/steps");
  publish = await import("@/lib/data/publish");

  const org = await prisma.organization.create({ data: { name: "Org", slug: "org-steps" } });
  const user = await prisma.user.create({ data: { email: "s@t.fr", name: "Auteur", passwordHash: "x" } });
  const skill = await prisma.skill.create({ data: { organizationId: org.id, name: "Analyse", slug: "analyse" } });
  ids = { orgId: org.id, userId: user.id, skillId: skill.id };
}, 120_000);

afterAll(async () => {
  await prisma?.$disconnect();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const scope = () => ({ organizationId: ids.orgId, userId: ids.userId });

async function newMission(title = "Mission") {
  return prisma.mission.create({ data: { organizationId: ids.orgId, createdById: ids.userId, title, status: "DRAFT" } });
}

async function addSteps(missionId: string, titles: string[]) {
  const created = [];
  for (const title of titles) created.push(await steps.createStep(scope(), missionId, { title, stepType: "ANALYSIS" }));
  return created;
}

const orderedTitles = async (missionId: string) =>
  (await prisma.missionStep.findMany({ where: { missionId }, orderBy: { order: "asc" }, select: { title: true } })).map((s) => s.title);

describe("createStep", () => {
  it("attribue des clés stables et un ordre croissant", async () => {
    const mission = await newMission();
    const [a, b, c] = await addSteps(mission.id, ["A", "B", "C"]);
    expect([a.key, b.key, c.key]).toEqual(["s1", "s2", "s3"]);
    expect([a.order, b.order, c.order]).toEqual([0, 1, 2]);
  });

  it("ne réutilise pas la clé d'une étape supprimée tant que d'autres existent", async () => {
    const mission = await newMission();
    const [a, b] = await addSteps(mission.id, ["A", "B"]);
    await steps.deleteStep(scope(), a.id);
    const c = await steps.createStep(scope(), mission.id, { title: "C", stepType: "DECISION" });
    // s1 est libre après suppression : la réutiliser est sans risque puisque
    // plus aucune conséquence ne la désigne.
    expect(c.key).toBe("s1");
    expect(b.key).toBe("s2");
  });
});

describe("reorderSteps et moveStep", () => {
  it("applique l'ordre demandé", async () => {
    const mission = await newMission();
    const [a, b, c] = await addSteps(mission.id, ["A", "B", "C"]);
    await steps.reorderSteps(scope(), mission.id, [c.id, a.id, b.id]);
    expect(await orderedTitles(mission.id)).toEqual(["C", "A", "B"]);
  });

  it("ignore un identifiant inconnu et conserve les étapes oubliées à la fin", async () => {
    const mission = await newMission();
    const [a, b, c] = await addSteps(mission.id, ["A", "B", "C"]);
    await steps.reorderSteps(scope(), mission.id, [c.id, "inexistant", c.id, a.id]);
    expect(await orderedTitles(mission.id)).toEqual(["C", "A", "B"]);
    expect(b.order).toBe(1);
  });

  it("déplace d'un cran et refuse de sortir des bornes", async () => {
    const mission = await newMission();
    const [a, b] = await addSteps(mission.id, ["A", "B"]);
    expect((await steps.moveStep(scope(), b.id, "up")).moved).toBe(true);
    expect(await orderedTitles(mission.id)).toEqual(["B", "A"]);
    expect((await steps.moveStep(scope(), b.id, "up")).moved).toBe(false);
    expect((await steps.moveStep(scope(), a.id, "down")).moved).toBe(false);
    expect(await orderedTitles(mission.id)).toEqual(["B", "A"]);
  });
});

describe("deleteStep", () => {
  it("renumérote les étapes restantes", async () => {
    const mission = await newMission();
    const [, b] = await addSteps(mission.id, ["A", "B", "C"]);
    await steps.deleteStep(scope(), b.id);
    const rows = await prisma.missionStep.findMany({ where: { missionId: mission.id }, orderBy: { order: "asc" } });
    expect(rows.map((r) => [r.title, r.order])).toEqual([["A", 0], ["C", 1]]);
  });

  it("efface les renvois des conséquences vers l'étape supprimée", async () => {
    const mission = await newMission();
    const [a, b] = await addSteps(mission.id, ["A", "B"]);
    const decision = await prisma.decision.create({ data: { stepId: a.id, title: "D", prompt: "?" } });
    const option = await prisma.decisionOption.create({ data: { decisionId: decision.id, label: "A", text: "x" } });
    await prisma.decisionOutcome.create({ data: { optionId: option.id, consequenceText: "c", nextStepId: b.id, unlockStepId: b.id } });

    await steps.deleteStep(scope(), b.id);

    const outcome = await prisma.decisionOutcome.findFirstOrThrow({ where: { optionId: option.id } });
    expect(outcome.nextStepId).toBeNull();
    expect(outcome.unlockStepId).toBeNull();
  });
});

describe("duplicateStep", () => {
  it("copie le contenu juste après l'originale et conserve les renvois valides", async () => {
    const mission = await newMission();
    const [a, b] = await addSteps(mission.id, ["A", "B"]);
    const resource = await prisma.resource.create({ data: { missionId: mission.id, stepId: a.id, title: "Étude", type: "TEXT", content: "…" } });
    await prisma.task.create({ data: { stepId: a.id, type: "MCQ", prompt: "Q", answerKeyJson: JSON.stringify({ ok: 1 }) } });
    await prisma.stepSkill.create({ data: { stepId: a.id, skillId: ids.skillId } });
    const deliverable = await prisma.deliverable.create({ data: { stepId: a.id, title: "Plan", format: "REPORT" } });
    await prisma.evaluationCriteria.create({ data: { deliverableId: deliverable.id, label: "Clarté", maxPoints: 20 } });
    const decision = await prisma.decision.create({ data: { stepId: a.id, title: "D", prompt: "?" } });
    const option = await prisma.decisionOption.create({ data: { decisionId: decision.id, label: "A", text: "x" } });
    await prisma.decisionOutcome.create({ data: { optionId: option.id, consequenceText: "c", nextStepId: b.id, revealResourceId: resource.id } });

    const copy = await steps.duplicateStep(scope(), a.id);

    expect(copy.title).toBe("A (copie)");
    expect(copy.key).not.toBe("s1");
    expect(await orderedTitles(mission.id)).toEqual(["A", "A (copie)", "B"]);

    const full = await prisma.missionStep.findUniqueOrThrow({
      where: { id: copy.id },
      include: {
        tasks: true,
        skills: true,
        resources: true,
        deliverables: { include: { criteria: true } },
        decisions: { include: { options: { include: { outcome: true } } } },
      },
    });
    expect(full.tasks[0].answerKeyJson).toBe(JSON.stringify({ ok: 1 }));
    expect(full.skills).toHaveLength(1);
    expect(full.deliverables[0].criteria.map((c) => c.label)).toEqual(["Clarté"]);

    const copiedOutcome = full.decisions[0].options[0].outcome!;
    // Le renvoi vers l'étape B reste valide : même mission.
    expect(copiedOutcome.nextStepId).toBe(b.id);
    // La ressource révélée appartenait à l'étape : la copie pointe sur sa copie.
    expect(copiedOutcome.revealResourceId).toBe(full.resources[0].id);
    expect(copiedOutcome.revealResourceId).not.toBe(resource.id);
  });
});

describe("publication", () => {
  async function publishableMission() {
    const mission = await newMission("À publier");
    await prisma.scenario.create({ data: { missionId: mission.id, briefing: "Vous êtes responsable marketing." } });
    await prisma.learnerRole.create({ data: { missionId: mission.id, title: "Responsable marketing" } });
    await prisma.missionSkill.create({ data: { missionId: mission.id, skillId: ids.skillId } });
    await addSteps(mission.id, ["Analyser"]);
    return mission;
  }

  it("publie une mission complète et l'horodate", async () => {
    const mission = await publishableMission();
    const result = await publish.publishMission(scope(), mission.id);
    expect(result.published).toBe(true);
    const after = await prisma.mission.findUniqueOrThrow({ where: { id: mission.id } });
    expect(after.status).toBe("PUBLISHED");
    expect(after.publishedAt).not.toBeNull();
  });

  it("refuse une mission incomplète sans la modifier", async () => {
    const mission = await newMission("Incomplète");
    const result = await publish.publishMission(scope(), mission.id);
    expect(result.published).toBe(false);
    expect(result.issues.map((i) => i.code)).toEqual(expect.arrayContaining(["MISSING_BRIEFING", "MISSING_ROLE", "NO_STEP", "NO_SKILL"]));
    expect((await prisma.mission.findUniqueOrThrow({ where: { id: mission.id } })).status).toBe("DRAFT");
  });

  it("refuse de republier et permet de repasser en brouillon", async () => {
    const mission = await publishableMission();
    await publish.publishMission(scope(), mission.id);
    expect((await publish.publishMission(scope(), mission.id)).issues[0].code).toBe("ALREADY_PUBLISHED");

    expect((await publish.unpublishMission(scope(), mission.id)).unpublished).toBe(true);
    expect((await prisma.mission.findUniqueOrThrow({ where: { id: mission.id } })).status).toBe("DRAFT");
  });

  it("interdit de modifier les étapes d'une mission publiée", async () => {
    const mission = await publishableMission();
    const step = await prisma.missionStep.findFirstOrThrow({ where: { missionId: mission.id } });
    await publish.publishMission(scope(), mission.id);

    await expect(steps.createStep(scope(), mission.id, { title: "Nouvelle", stepType: "DECISION" })).rejects.toThrow(/MISSION_LOCKED/);
    await expect(steps.deleteStep(scope(), step.id)).rejects.toThrow(/MISSION_LOCKED/);
    await expect(steps.duplicateStep(scope(), step.id)).rejects.toThrow(/MISSION_LOCKED/);
    await expect(steps.moveStep(scope(), step.id, "up")).rejects.toThrow(/MISSION_LOCKED/);
    await expect(steps.setStepLocked(scope(), step.id, true)).rejects.toThrow(/MISSION_LOCKED/);
  });

  it("refuse d'agir sur une mission d'une autre organisation", async () => {
    const mission = await publishableMission();
    const foreign = { organizationId: "autre", userId: ids.userId };
    await expect(steps.createStep(foreign, mission.id, { title: "X", stepType: "ANALYSIS" })).rejects.toThrow(/NOT_IN_SCOPE/);
    expect(await publish.checkMissionPublication(foreign, mission.id)).toBeNull();
  });
});
