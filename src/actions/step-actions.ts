"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authorizeAction } from "@/lib/auth/current-user";
import { fieldErrorsFrom, formString, type FormState } from "@/lib/auth/schemas";
import { logAudit } from "@/lib/audit";
import { track } from "@/lib/analytics/track";
import { ForbiddenError } from "@/lib/authz/permissions";
import { MissionLockedError, NotInScopeError, type OrgScope } from "@/lib/data/scope";
import { createStep, deleteStep, duplicateStep, moveStep, reorderSteps, setStepLocked, updateStep } from "@/lib/data/steps";
import { stepCreateSchema, stepUpdateSchema } from "@/lib/data/step-schemas";
import { publishMission, unpublishMission } from "@/lib/data/publish";

function toFormError(e: unknown): FormState {
  if (e instanceof ForbiddenError) return { error: "Vous n'avez pas les droits pour cette action." };
  if (e instanceof NotInScopeError) return { error: "Élément introuvable dans cette organisation." };
  if (e instanceof MissionLockedError)
    return { error: "Cette mission est publiée : ses étapes ne peuvent plus être modifiées. Dépubliez-la ou dupliquez-la." };
  if (e instanceof Error && e.message === "UNAUTHENTICATED") return { error: "Session expirée. Reconnectez-vous." };
  throw e;
}

async function scopeFor(permission: Parameters<typeof authorizeAction>[0]) {
  const { user, membership } = await authorizeAction(permission);
  const scope: OrgScope = { organizationId: membership.organizationId, userId: user.id };
  return scope;
}

const missionPath = (missionId: string) => `/app/trainer/missions/${missionId}`;

export async function createStepAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:update");
    const missionId = formString(formData, "missionId");
    const parsed = stepCreateSchema.safeParse({ title: formString(formData, "title"), stepType: formString(formData, "stepType") });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
    const step = await createStep(scope, missionId, parsed.data);
    await logAudit({ organizationId: scope.organizationId, userId: scope.userId, action: "step.create", targetType: "MissionStep", targetId: step.id, meta: { missionId, key: step.key } });
    revalidatePath(missionPath(missionId));
    return { success: `Étape « ${step.title} » ajoutée (clé ${step.key}).` };
  } catch (e) {
    return toFormError(e);
  }
}

export async function updateStepAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:update");
    const stepId = formString(formData, "stepId");
    const missionId = formString(formData, "missionId");
    const parsed = stepUpdateSchema.safeParse({
      title: formString(formData, "title"),
      stepType: formString(formData, "stepType"),
      objective: formString(formData, "objective"),
      context: formString(formData, "context"),
      instruction: formString(formData, "instruction"),
      estimatedMinutes: formString(formData, "estimatedMinutes"),
      maxScore: formString(formData, "maxScore"),
      isOptional: formString(formData, "isOptional"),
      successCriteria: formString(formData, "successCriteria"),
      feedbackSuccess: formString(formData, "feedbackSuccess"),
      feedbackPartial: formString(formData, "feedbackPartial"),
      feedbackFailure: formString(formData, "feedbackFailure"),
    });
    if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
    await updateStep(scope, stepId, parsed.data);
    revalidatePath(missionPath(missionId));
    revalidatePath(`${missionPath(missionId)}/steps/${stepId}`);
    return { success: "Étape enregistrée." };
  } catch (e) {
    return toFormError(e);
  }
}

export async function duplicateStepAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:update");
    const missionId = formString(formData, "missionId");
    const copy = await duplicateStep(scope, formString(formData, "stepId"));
    revalidatePath(missionPath(missionId));
    return { success: `Étape dupliquée : « ${copy.title} ».` };
  } catch (e) {
    return toFormError(e);
  }
}

export async function deleteStepAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:update");
    const missionId = formString(formData, "missionId");
    await deleteStep(scope, formString(formData, "stepId"));
    await logAudit({ organizationId: scope.organizationId, userId: scope.userId, action: "step.delete", targetType: "MissionStep", targetId: formString(formData, "stepId"), meta: { missionId } });
    revalidatePath(missionPath(missionId));
    return { success: "Étape supprimée." };
  } catch (e) {
    return toFormError(e);
  }
}

export async function moveStepAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:update");
    const direction = formString(formData, "direction") === "up" ? "up" : "down";
    const result = await moveStep(scope, formString(formData, "stepId"), direction);
    revalidatePath(missionPath(result.missionId));
    if (!result.moved) return { error: direction === "up" ? "Cette étape est déjà la première." : "Cette étape est déjà la dernière." };
    return { success: direction === "up" ? "Étape remontée." : "Étape descendue." };
  } catch (e) {
    return toFormError(e);
  }
}

/** Réordonnancement issu du glisser-déposer : une seule requête pour tout l'ordre. */
export async function reorderStepsAction(missionId: string, orderedIds: string[]): Promise<{ ok: boolean; error?: string }> {
  try {
    const scope = await scopeFor("mission:update");
    await reorderSteps(scope, missionId, orderedIds.slice(0, 60));
    revalidatePath(missionPath(missionId));
    return { ok: true };
  } catch (e) {
    const state = toFormError(e);
    return { ok: false, error: state?.error ?? "Réorganisation impossible." };
  }
}

export async function toggleStepLockAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:update");
    const missionId = formString(formData, "missionId");
    const locked = formString(formData, "locked") === "true";
    const step = await setStepLocked(scope, formString(formData, "stepId"), locked);
    revalidatePath(missionPath(missionId));
    return { success: step.isLocked ? "Étape verrouillée : elle ne s'ouvrira que si une conséquence la débloque." : "Étape déverrouillée." };
  } catch (e) {
    return toFormError(e);
  }
}

export async function publishMissionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:publish");
    const missionId = formString(formData, "missionId");
    const result = await publishMission(scope, missionId);
    revalidatePath(missionPath(missionId));
    revalidatePath("/app/trainer/missions");
    if (!result.published) {
      return { error: `Publication impossible : ${result.issues.map((i) => i.message).join(" ")}` };
    }
    await logAudit({ organizationId: scope.organizationId, userId: scope.userId, action: "mission.publish", targetType: "Mission", targetId: missionId });
    await track({ name: "mission_published", organizationId: scope.organizationId, userId: scope.userId, missionId });
    return { success: "Mission publiée. Vous pouvez maintenant lancer une session." };
  } catch (e) {
    return toFormError(e);
  }
}

export async function unpublishMissionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const scope = await scopeFor("mission:publish");
    const missionId = formString(formData, "missionId");
    const result = await unpublishMission(scope, missionId);
    revalidatePath(missionPath(missionId));
    revalidatePath("/app/trainer/missions");
    if (!result.unpublished) return { error: "Cette mission n'est pas publiée." };
    await logAudit({ organizationId: scope.organizationId, userId: scope.userId, action: "mission.unpublish", targetType: "Mission", targetId: missionId });
    return { success: "Mission repassée en brouillon : vous pouvez la modifier." };
  } catch (e) {
    return toFormError(e);
  }
}

/** Ouvre l'éditeur d'une étape. */
export async function openStepAction(formData: FormData) {
  await authorizeAction("mission:read");
  redirect(`/app/trainer/missions/${formString(formData, "missionId")}/steps/${formString(formData, "stepId")}`);
}
