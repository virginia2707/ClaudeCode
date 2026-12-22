"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/actions/types";

export function SubmitButton({ children, className = "btn btn-primary" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? "Un instant…" : children}
    </button>
  );
}

/** Formulaire relié à une action serveur, avec affichage des erreurs et du message de succès. */
export function ActionForm({
  action,
  children,
  submitLabel,
  className = "space-y-4",
  buttonClassName,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submitLabel: string;
  className?: string;
  buttonClassName?: string;
}) {
  const [state, formAction] = useActionState(action, {} as ActionState);
  return (
    <form action={formAction} className={className}>
      {children}
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="rounded-xl bg-sage-soft px-4 py-3 text-sm text-sage">
          {state.ok}
        </p>
      )}
      <SubmitButton className={buttonClassName}>{submitLabel}</SubmitButton>
    </form>
  );
}

/** Bouton d'action rapide (formulaire sans retour) avec confirmation optionnelle. */
export function QuickButton({
  action,
  fields,
  label,
  className = "btn btn-ghost btn-sm",
  confirm,
}: {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: string;
  className?: string;
  confirm?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton className={className}>{label}</SubmitButton>
    </form>
  );
}
