import "server-only";
import { prisma } from "@/lib/prisma";
import { editableMissionInScope, NotInScopeError, type OrgScope } from "@/lib/data/scope";
import type { z } from "zod";
import type { stepCreateSchema, stepUpdateSchema } from "@/lib/data/step-schemas";

type CreateInput = z.infer<typeof stepCreateSchema>;
type UpdateInput = z.infer<typeof stepUpdateSchema>;

const orEmpty = (v: string | undefined) => v ?? "";

/** Charge une étape et sa mission, en refusant toute mission figée. */
async function stepInEditableMission(scope: OrgScope, stepId: string) {
  const step = await prisma.missionStep.findFirst({
    where: { id: stepId, mission: { organizationId: scope.organizationId } },
    include: { mission: { select: { id: true, status: true } } },
  });
  if (!step) throw new NotInScopeError("MissionStep", stepId);
  await editableMissionInScope(scope, step.missionId);
  return step;
}

/** Clé stable référencée par le branchement : jamais réutilisée dans la mission. */
async function nextStepKey(missionId: string) {
  const steps = await prisma.missionStep.findMany({ where: { missionId }, select: { key: true } });
  const used = new Set(steps.map((s) => s.key));
  for (let i = 1; i < 500; i++) {
    const key = `s${i}`;
    if (!used.has(key)) return key;
  }
  return `s${Date.now()}`;
}

export async function listSteps(scope: OrgScope, missionId: string) {
  return prisma.missionStep.findMany({
    where: { missionId, mission: { organizationId: scope.organizationId } },
    orderBy: { order: "asc" },
    include: { _count: { select: { tasks: true, decisions: true, deliverables: true, resources: true, datasets: true } } },
  });
}

export async function getStep(scope: OrgScope, stepId: string) {
  return prisma.missionStep.findFirst({
    where: { id: stepId, mission: { organizationId: scope.organizationId } },
    include: {
      mission: { select: { id: true, title: true, status: true } },
      _count: { select: { tasks: true, decisions: true, deliverables: true } },
    },
  });
}

export async function createStep(scope: OrgScope, missionId: string, input: CreateInput) {
  const mission = await editableMissionInScope(scope, missionId);
  const count = await prisma.missionStep.count({ where: { missionId: mission.id } });
  return prisma.missionStep.create({
    data: {
      missionId: mission.id,
      order: count,
      key: await nextStepKey(mission.id),
      title: input.title,
      stepType: input.stepType,
    },
  });
}

export async function updateStep(scope: OrgScope, stepId: string, input: UpdateInput) {
  const step = await stepInEditableMission(scope, stepId);
  return prisma.missionStep.update({
    where: { id: step.id },
    data: {
      title: input.title,
      stepType: input.stepType,
      objective: orEmpty(input.objective),
      context: orEmpty(input.context),
      instruction: orEmpty(input.instruction),
      estimatedMinutes: input.estimatedMinutes,
      maxScore: input.maxScore,
      isOptional: input.isOptional === "on",
      successCriteria: orEmpty(input.successCriteria),
      feedbackSuccess: orEmpty(input.feedbackSuccess),
      feedbackPartial: orEmpty(input.feedbackPartial),
      feedbackFailure: orEmpty(input.feedbackFailure),
    },
  });
}

export async function setStepLocked(scope: OrgScope, stepId: string, locked: boolean) {
  const step = await stepInEditableMission(scope, stepId);
  return prisma.missionStep.update({ where: { id: step.id }, data: { isLocked: locked } });
}

/**
 * Supprime une étape. Les conséquences qui la désignaient comme étape suivante
 * ou débloquée sont remises à zéro : sinon le moteur enverrait l'apprenant
 * vers une étape inexistante.
 */
export async function deleteStep(scope: OrgScope, stepId: string) {
  const step = await stepInEditableMission(scope, stepId);
  await prisma.$transaction(async (tx) => {
    await tx.decisionOutcome.updateMany({ where: { nextStepId: step.id }, data: { nextStepId: null } });
    await tx.decisionOutcome.updateMany({ where: { unlockStepId: step.id }, data: { unlockStepId: null } });
    await tx.missionStep.delete({ where: { id: step.id } });
    const rest = await tx.missionStep.findMany({ where: { missionId: step.missionId }, orderBy: { order: "asc" }, select: { id: true } });
    for (const [index, s] of rest.entries()) {
      await tx.missionStep.update({ where: { id: s.id }, data: { order: index } });
    }
  });
  return step.missionId;
}

/** Réordonne les étapes. Les identifiants inconnus sont ignorés, les oubliés conservés à la fin. */
export async function reorderSteps(scope: OrgScope, missionId: string, orderedIds: string[]) {
  const mission = await editableMissionInScope(scope, missionId);
  const steps = await prisma.missionStep.findMany({ where: { missionId: mission.id }, orderBy: { order: "asc" }, select: { id: true } });
  const known = new Set(steps.map((s) => s.id));
  const seen = new Set<string>();
  const final: string[] = [];
  for (const id of orderedIds) {
    if (known.has(id) && !seen.has(id)) {
      seen.add(id);
      final.push(id);
    }
  }
  for (const s of steps) if (!seen.has(s.id)) final.push(s.id);

  await prisma.$transaction(final.map((id, index) => prisma.missionStep.update({ where: { id }, data: { order: index } })));
  return final;
}

/** Déplace une étape d'un cran : équivalent clavier du glisser-déposer. */
export async function moveStep(scope: OrgScope, stepId: string, direction: "up" | "down") {
  const step = await stepInEditableMission(scope, stepId);
  const steps = await prisma.missionStep.findMany({ where: { missionId: step.missionId }, orderBy: { order: "asc" }, select: { id: true } });
  const index = steps.findIndex((s) => s.id === step.id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index === -1 || target < 0 || target >= steps.length) return { moved: false as const, missionId: step.missionId };
  const ids = steps.map((s) => s.id);
  [ids[index], ids[target]] = [ids[target], ids[index]];
  await reorderSteps(scope, step.missionId, ids);
  return { moved: true as const, missionId: step.missionId };
}

/**
 * Duplique une étape juste après l'originale, avec son contenu. Les renvois
 * vers d'autres étapes restent valides (même mission) ; une ressource propre à
 * l'étape est copiée et la conséquence qui la révélait pointe sur la copie.
 */
export async function duplicateStep(scope: OrgScope, stepId: string) {
  const source = await prisma.missionStep.findFirst({
    where: { id: stepId, mission: { organizationId: scope.organizationId } },
    include: {
      tasks: true,
      skills: true,
      criteria: true,
      resources: true,
      datasets: true,
      deliverables: { include: { criteria: true } },
      decisions: { include: { options: { include: { outcome: true } } } },
    },
  });
  if (!source) throw new NotInScopeError("MissionStep", stepId);
  await editableMissionInScope(scope, source.missionId);

  return prisma.$transaction(async (tx) => {
    // Faire de la place : sans ce décalage, la copie partagerait son rang avec
    // l'étape suivante et se retrouverait derrière elle.
    const following = await tx.missionStep.findMany({
      where: { missionId: source.missionId, order: { gt: source.order } },
      orderBy: { order: "desc" },
      select: { id: true, order: true },
    });
    for (const s of following) {
      await tx.missionStep.update({ where: { id: s.id }, data: { order: s.order + 1 } });
    }

    const copy = await tx.missionStep.create({
      data: {
        missionId: source.missionId,
        order: source.order + 1,
        key: await nextStepKey(source.missionId),
        title: `${source.title} (copie)`,
        objective: source.objective,
        context: source.context,
        instruction: source.instruction,
        stepType: source.stepType,
        estimatedMinutes: source.estimatedMinutes,
        isOptional: source.isOptional,
        isLocked: source.isLocked,
        unlockRuleJson: source.unlockRuleJson,
        maxScore: source.maxScore,
        successCriteria: source.successCriteria,
        feedbackSuccess: source.feedbackSuccess,
        feedbackPartial: source.feedbackPartial,
        feedbackFailure: source.feedbackFailure,
      },
    });

    const resourceIdMap = new Map<string, string>();
    for (const r of source.resources) {
      const { id: _id, stepId: _s, ...rest } = r;
      const created = await tx.resource.create({ data: { ...rest, stepId: copy.id } });
      resourceIdMap.set(r.id, created.id);
    }
    for (const d of source.datasets) {
      const { id: _id, stepId: _s, ...rest } = d;
      await tx.dataSet.create({ data: { ...rest, stepId: copy.id } });
    }
    for (const t of source.tasks) {
      const { id: _id, stepId: _s, ...rest } = t;
      await tx.task.create({ data: { ...rest, stepId: copy.id } });
    }
    for (const sk of source.skills) {
      const { id: _id, stepId: _s, ...rest } = sk;
      await tx.stepSkill.create({ data: { ...rest, stepId: copy.id } });
    }
    for (const c of source.criteria) {
      const { id: _id, missionId: _m, stepId: _s, deliverableId: _d, ...rest } = c;
      await tx.evaluationCriteria.create({ data: { ...rest, stepId: copy.id } });
    }
    for (const del of source.deliverables) {
      const { id: _id, stepId: _s, criteria, ...rest } = del;
      const createdDeliverable = await tx.deliverable.create({ data: { ...rest, stepId: copy.id } });
      for (const c of criteria) {
        const { id: _cid, missionId: _m, stepId: _cs, deliverableId: _d, ...criterion } = c;
        await tx.evaluationCriteria.create({ data: { ...criterion, deliverableId: createdDeliverable.id } });
      }
    }
    for (const dec of source.decisions) {
      const created = await tx.decision.create({
        data: {
          stepId: copy.id,
          order: dec.order,
          title: dec.title,
          prompt: dec.prompt,
          allowMultiple: dec.allowMultiple,
          requireJustification: dec.requireJustification,
          maxScore: dec.maxScore,
        },
      });
      for (const opt of dec.options) {
        const { id: _id, decisionId: _d, outcome, ...rest } = opt;
        const newOption = await tx.decisionOption.create({ data: { ...rest, decisionId: created.id } });
        if (outcome) {
          const { id: _oid, optionId: _o, revealResourceId, ...outcomeRest } = outcome;
          await tx.decisionOutcome.create({
            data: {
              ...outcomeRest,
              optionId: newOption.id,
              // La ressource révélée suit la copie si elle appartenait à l'étape.
              revealResourceId: revealResourceId ? (resourceIdMap.get(revealResourceId) ?? revealResourceId) : null,
            },
          });
        }
      }
    }

    return copy;
  });
}
