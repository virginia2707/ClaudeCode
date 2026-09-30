"use client";

import { useActionState } from "react";
import { updateStepAction } from "@/actions/step-actions";
import { FormFeedback } from "@/components/auth/form-feedback";
import { SubmitButton } from "@/components/auth/submit-button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ACTION_TYPES, ACTION_TYPE_REGISTRY } from "@/lib/mission-engine/types";

export type StepFormValues = {
  id: string;
  title: string;
  stepType: string;
  objective: string;
  context: string;
  instruction: string;
  estimatedMinutes: number;
  maxScore: number;
  isOptional: boolean;
  successCriteria: string;
  feedbackSuccess: string;
  feedbackPartial: string;
  feedbackFailure: string;
};

export function StepForm({ missionId, step, locked }: { missionId: string; step: StepFormValues; locked: boolean }) {
  const [state, action] = useActionState(updateStepAction, undefined);
  const available = ACTION_TYPES.filter((t) => t !== "BRIEFING" && t !== "DEBRIEF");

  return (
    <form action={action} aria-label="Étape" className="space-y-8" noValidate>
      <input type="hidden" name="missionId" value={missionId} />
      <input type="hidden" name="stepId" value={step.id} />
      <FormFeedback state={state} />

      <fieldset disabled={locked} className={locked ? "space-y-8 opacity-70" : "space-y-8"}>
        <section aria-labelledby="step-identity" className="space-y-4">
          <h2 id="step-identity" className="h3">
            Identité de l&apos;étape
          </h2>
          <Field id="step-edit-title" label="Titre" error={state?.fieldErrors?.title} required>
            {(p) => <Input {...p} name="title" defaultValue={step.title} maxLength={120} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="step-edit-type" label="Type d'action" hint="Détermine ce que l'apprenant fait et comment c'est évalué." error={state?.fieldErrors?.stepType}>
              {(p) => (
                <Select {...p} name="stepType" defaultValue={step.stepType}>
                  {available.map((t) => (
                    <option key={t} value={t}>
                      {ACTION_TYPE_REGISTRY[t].label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field id="step-edit-minutes" label="Durée estimée (minutes)" error={state?.fieldErrors?.estimatedMinutes}>
              {(p) => <Input {...p} name="estimatedMinutes" type="number" min={1} max={240} defaultValue={String(step.estimatedMinutes)} />}
            </Field>
            <Field id="step-edit-score" label="Points de l'étape" hint="0 si l'étape ne compte pas dans le score." error={state?.fieldErrors?.maxScore}>
              {(p) => <Input {...p} name="maxScore" type="number" min={0} max={100} defaultValue={String(step.maxScore)} />}
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-bg-elevated p-3">
            <input type="checkbox" name="isOptional" defaultChecked={step.isOptional} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
            <span>
              <span className="block text-sm font-medium">Étape facultative</span>
              <span className="block text-xs text-text-secondary">L&apos;apprenant peut la passer sans bloquer la mission.</span>
            </span>
          </label>
        </section>

        <section aria-labelledby="step-content" className="space-y-4">
          <h2 id="step-content" className="h3">
            Ce que voit l&apos;apprenant
          </h2>
          <Field id="step-edit-objective" label="Objectif de l'étape" hint="Ce que l'apprenant doit obtenir ici." error={state?.fieldErrors?.objective}>
            {(p) => <Textarea {...p} name="objective" rows={2} defaultValue={step.objective} />}
          </Field>
          <Field id="step-edit-context" label="Contexte" hint="Ce qui a changé depuis l'étape précédente." error={state?.fieldErrors?.context}>
            {(p) => <Textarea {...p} name="context" rows={3} defaultValue={step.context} />}
          </Field>
          <Field id="step-edit-instruction" label="Consigne" hint="L'action attendue, formulée à l'impératif." error={state?.fieldErrors?.instruction}>
            {(p) => <Textarea {...p} name="instruction" rows={3} defaultValue={step.instruction} />}
          </Field>
        </section>

        <section aria-labelledby="step-grading" className="space-y-4">
          <h2 id="step-grading" className="h3">
            Réussite et feedback
          </h2>
          <Field
            id="step-edit-criteria"
            label="Critères de réussite"
            hint="Réservé au formateur et à l'évaluation : jamais envoyé au navigateur de l'apprenant."
            error={state?.fieldErrors?.successCriteria}
          >
            {(p) => <Textarea {...p} name="successCriteria" rows={3} defaultValue={step.successCriteria} />}
          </Field>
          <Field id="step-edit-fb-success" label="Feedback en cas de réussite" error={state?.fieldErrors?.feedbackSuccess}>
            {(p) => <Textarea {...p} name="feedbackSuccess" rows={2} defaultValue={step.feedbackSuccess} />}
          </Field>
          <Field id="step-edit-fb-partial" label="Feedback en cas de réussite partielle" error={state?.fieldErrors?.feedbackPartial}>
            {(p) => <Textarea {...p} name="feedbackPartial" rows={2} defaultValue={step.feedbackPartial} />}
          </Field>
          <Field
            id="step-edit-fb-failure"
            label="Feedback en cas d'échec"
            hint="Expliquez la conséquence et la piste de correction, pas seulement l'erreur."
            error={state?.fieldErrors?.feedbackFailure}
          >
            {(p) => <Textarea {...p} name="feedbackFailure" rows={2} defaultValue={step.feedbackFailure} />}
          </Field>
        </section>
      </fieldset>

      {!locked && <SubmitButton size="lg" pendingLabel="Enregistrement…">Enregistrer l&apos;étape</SubmitButton>}
    </form>
  );
}
