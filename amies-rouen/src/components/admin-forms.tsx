"use client";
import { rejectEvent, banUser } from "@/actions/admin-actions";
import { SubmitButton } from "@/components/action-form";

export function RejectForm({ eventId }: { eventId: string }) {
  return (
    <form action={rejectEvent} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input name="reason" placeholder="Motif du refus (visible par l'organisatrice)" className="field w-64" aria-label="Motif du refus" />
      <SubmitButton className="btn btn-ghost btn-sm">Refuser</SubmitButton>
    </form>
  );
}

export function BanForm({ userId }: { userId: string }) {
  return (
    <form action={banUser} onSubmit={(e) => { if (!window.confirm("Bannir ce compte ? Il sera retiré des sorties à venir.")) e.preventDefault(); }} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <input name="reason" placeholder="Motif (interne)" className="field w-48" aria-label="Motif du bannissement" />
      <SubmitButton className="btn btn-danger btn-sm">Bannir</SubmitButton>
    </form>
  );
}
