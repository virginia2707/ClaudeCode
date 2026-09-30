"use client";

import Link from "next/link";
import { useActionState, useId, useState, useTransition } from "react";
import {
  createStepAction,
  deleteStepAction,
  duplicateStepAction,
  moveStepAction,
  reorderStepsAction,
  toggleStepLockAction,
} from "@/actions/step-actions";
import { FormFeedback } from "@/components/auth/form-feedback";
import { SubmitButton } from "@/components/auth/submit-button";
import { ConfirmAction } from "@/components/trainer/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { ACTION_TYPES, ACTION_TYPE_REGISTRY, type ActionType } from "@/lib/mission-engine/types";
import { cn } from "@/lib/utils/cn";

export type StepRow = {
  id: string;
  key: string;
  title: string;
  stepType: string;
  estimatedMinutes: number;
  isOptional: boolean;
  isLocked: boolean;
  counts: { tasks: number; decisions: number; deliverables: number; resources: number; datasets: number };
};

function StepMeta({ step }: { step: StepRow }) {
  const parts = [
    step.counts.tasks > 0 && `${step.counts.tasks} tâche${step.counts.tasks > 1 ? "s" : ""}`,
    step.counts.decisions > 0 && `${step.counts.decisions} décision${step.counts.decisions > 1 ? "s" : ""}`,
    step.counts.deliverables > 0 && `${step.counts.deliverables} livrable${step.counts.deliverables > 1 ? "s" : ""}`,
    step.counts.resources > 0 && `${step.counts.resources} ressource${step.counts.resources > 1 ? "s" : ""}`,
    step.counts.datasets > 0 && `${step.counts.datasets} jeu${step.counts.datasets > 1 ? "x" : ""} de données`,
  ].filter(Boolean) as string[];
  return (
    <p className="mt-1 text-xs text-text-muted">
      <span className="mono-num">{step.estimatedMinutes}</span> min
      {parts.length > 0 ? ` · ${parts.join(" · ")}` : " · aucun contenu"}
    </p>
  );
}

export function StepList({ missionId, steps, locked }: { missionId: string; steps: StepRow[]; locked: boolean }) {
  // L'état local ne retient QUE l'ordre affiché pendant un glisser-déposer.
  // Le contenu de chaque étape vient toujours du serveur : sinon un
  // verrouillage ou un renommage resterait invisible jusqu'au rechargement.
  const [orderIds, setOrderIds] = useState<string[]>(() => steps.map((s) => s.id));
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [dragError, setDragError] = useState<string | null>(null);
  const statusId = useId();

  // L'ordre du serveur fait foi dès qu'il change. Motif d'ajustement d'état
  // pendant le rendu, préférable à un effet qui provoquerait un second rendu.
  const serverIds = steps.map((s) => s.id).join(",");
  const [serverSnapshot, setServerSnapshot] = useState(serverIds);
  if (serverIds !== serverSnapshot && !pending) {
    setServerSnapshot(serverIds);
    setOrderIds(steps.map((s) => s.id));
  }

  const byId = new Map(steps.map((s) => [s.id, s]));
  const order = orderIds.map((id) => byId.get(id)).filter((s): s is StepRow => Boolean(s));

  function persist(nextIds: string[]) {
    setOrderIds(nextIds);
    startTransition(async () => {
      const result = await reorderStepsAction(missionId, nextIds);
      if (!result.ok) {
        setDragError(result.error ?? "Réorganisation impossible.");
        setOrderIds(steps.map((s) => s.id));
      } else {
        setDragError(null);
      }
    });
  }

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = order.findIndex((s) => s.id === dragId);
    const to = order.findIndex((s) => s.id === targetId);
    if (from === -1 || to === -1) return;
    const next = order.map((s) => s.id);
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setDragId(null);
    setOverId(null);
    persist(next);
  }

  if (order.length === 0) {
    return (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary">
          Aucune étape. Une mission se déroule en étapes : analyser des données, décider, produire un livrable. Ajoutez la première ci-dessous.
        </p>
        <AddStepForm missionId={missionId} disabled={locked} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-text-secondary">
        Glissez une étape pour la déplacer, ou utilisez les boutons Monter et Descendre. L&apos;ordre définit le parcours par défaut ; une conséquence peut le
        détourner.
      </p>

      <p id={statusId} role="status" className="sr-only">
        {pending ? "Réorganisation en cours" : `${order.length} étapes`}
      </p>
      {dragError && (
        <p role="alert" className="text-sm text-danger">
          {dragError}
        </p>
      )}

      <ol className="space-y-2" aria-describedby={statusId}>
        {order.map((step, index) => {
          const definition = ACTION_TYPE_REGISTRY[step.stepType as ActionType];
          return (
            <li
              key={step.id}
              draggable={!locked}
              onDragStart={() => setDragId(step.id)}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
              onDragOver={(e) => {
                if (!dragId || locked) return;
                e.preventDefault();
                setOverId(step.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(step.id);
              }}
              className={cn(
                "card-inset flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-start sm:justify-between",
                dragId === step.id && "opacity-50",
                overId === step.id && dragId !== step.id && "border-accent",
              )}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span aria-hidden="true" className={cn("mt-0.5 select-none text-text-muted", locked ? "cursor-not-allowed" : "cursor-grab")}>
                  ⋮⋮
                </span>
                <span className="mono-num mt-0.5 text-xs text-text-muted">{String(index + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/app/trainer/missions/${missionId}/steps/${step.id}`} className="font-medium hover:text-accent">
                      {step.title}
                    </Link>
                    <Badge tone="accent">{definition?.label ?? step.stepType}</Badge>
                    <code className="mono-num text-xs text-text-muted">{step.key}</code>
                    {step.isOptional && <Badge>facultative</Badge>}
                    {step.isLocked && <Badge tone="signal">verrouillée</Badge>}
                  </div>
                  <StepMeta step={step} />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <MoveButton missionId={missionId} stepId={step.id} direction="up" disabled={locked || index === 0} />
                <MoveButton missionId={missionId} stepId={step.id} direction="down" disabled={locked || index === order.length - 1} />
                <LockButton missionId={missionId} stepId={step.id} locked={step.isLocked} disabled={locked} />
                <DuplicateButton missionId={missionId} stepId={step.id} disabled={locked} />
                {!locked && (
                  <ConfirmAction
                    action={deleteStepAction}
                    hiddenFields={{ missionId, stepId: step.id }}
                    label="Supprimer"
                    confirmLabel="Supprimer"
                    question="Confirmer ?"
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <AddStepForm missionId={missionId} disabled={locked} />
    </div>
  );
}

function MoveButton({ missionId, stepId, direction, disabled }: { missionId: string; stepId: string; direction: "up" | "down"; disabled: boolean }) {
  const [state, action] = useActionState(moveStepAction, undefined);
  const label = direction === "up" ? "Monter" : "Descendre";
  return (
    <form action={action}>
      <input type="hidden" name="missionId" value={missionId} />
      <input type="hidden" name="stepId" value={stepId} />
      <input type="hidden" name="direction" value={direction} />
      <button type="submit" disabled={disabled} className="btn btn-ghost btn-sm" title={label}>
        <Icon name="arrow-right" className={cn("h-4 w-4", direction === "up" ? "-rotate-90" : "rotate-90")} />
        <span className="sr-only">{label}</span>
      </button>
      {state?.error && (
        <span role="status" className="sr-only">
          {state.error}
        </span>
      )}
    </form>
  );
}

function LockButton({ missionId, stepId, locked, disabled }: { missionId: string; stepId: string; locked: boolean; disabled: boolean }) {
  const [, action] = useActionState(toggleStepLockAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="missionId" value={missionId} />
      <input type="hidden" name="stepId" value={stepId} />
      <input type="hidden" name="locked" value={locked ? "false" : "true"} />
      <button type="submit" disabled={disabled} className="btn btn-ghost btn-sm">
        {locked ? "Déverrouiller" : "Verrouiller"}
      </button>
    </form>
  );
}

function DuplicateButton({ missionId, stepId, disabled }: { missionId: string; stepId: string; disabled: boolean }) {
  const [, action] = useActionState(duplicateStepAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="missionId" value={missionId} />
      <input type="hidden" name="stepId" value={stepId} />
      <button type="submit" disabled={disabled} className="btn btn-ghost btn-sm">
        Dupliquer
      </button>
    </form>
  );
}

function AddStepForm({ missionId, disabled }: { missionId: string; disabled: boolean }) {
  const [state, action] = useActionState(createStepAction, undefined);
  const available = ACTION_TYPES.filter((t) => t !== "BRIEFING" && t !== "DEBRIEF");
  return (
    <form action={action} aria-label="Ajouter une étape" className="space-y-3 border-t border-border pt-5" noValidate>
      <input type="hidden" name="missionId" value={missionId} />
      <FormFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <Field id="step-title" label="Titre de l'étape" error={state?.fieldErrors?.title} required>
          {(p) => <Input {...p} name="title" placeholder="Analyser les données du marché" disabled={disabled} />}
        </Field>
        <Field id="step-type" label="Type d'action" error={state?.fieldErrors?.stepType}>
          {(p) => (
            <Select {...p} name="stepType" defaultValue="ANALYSIS" disabled={disabled}>
              {available.map((t) => (
                <option key={t} value={t}>
                  {ACTION_TYPE_REGISTRY[t].label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {disabled ? (
          <Button disabled aria-disabled="true">
            Ajouter l&apos;étape
          </Button>
        ) : (
          <SubmitButton pendingLabel="Ajout…">Ajouter l&apos;étape</SubmitButton>
        )}
      </div>
    </form>
  );
}
