import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hasActiveMembership } from "@/lib/auth";
import { EVENT_STATUS_LABEL, categoryLabel } from "@/lib/constants";
import { formatDateTime, formatPrice } from "@/lib/dates";
import { seatsTaken } from "@/lib/events";
import { QuickButton } from "@/components/action-form";
import { cancelRegistration, payForEvent, registerToEvent } from "@/actions/member-actions";
import { isMockPayment } from "@/lib/payments";
import { ReportForm, WhatsappForm } from "@/components/forms-member";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      organizer: { select: { id: true, firstName: true } },
      registrations: { where: { status: "CONFIRMED" }, include: { user: { select: { id: true, firstName: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!event) notFound();

  const isManager = !!user && (user.id === event.organizerId || user.role === "ADMIN");
  if (event.status !== "APPROVED" && !isManager) notFound();

  const member = !!user && hasActiveMembership(user);
  const myReg = user ? await prisma.registration.findUnique({ where: { eventId_userId: { eventId: id, userId: user.id } } }) : null;
  const taken = await seatsTaken(id);
  const left = event.capacity - taken;
  const past = event.startsAt.getTime() < Date.now();
  const showWhatsapp = event.whatsappLink && event.status === "APPROVED" && (isManager || myReg?.status === "CONFIRMED");
  const participants = member ? event.registrations.filter((r) => r.user.id !== user!.id) : [];
  const reportTargets = [
    ...(event.organizer.id !== user?.id ? [{ id: event.organizer.id, name: `${event.organizer.firstName} (organisatrice)` }] : []),
    ...participants.filter((p) => p.user.id !== event.organizer.id).map((p) => ({ id: p.user.id, name: p.user.firstName })),
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/evenements" className="text-sm text-brand underline">← Toutes les sorties</Link>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip">{categoryLabel(event.category)}</span>
          <span className={`chip ${event.priceCents > 0 ? "" : "chip-sage"}`}>{formatPrice(event.priceCents)}</span>
          {event.status !== "APPROVED" && <span className="chip chip-grey">{EVENT_STATUS_LABEL[event.status]}</span>}
        </div>
        <h1 className="font-display text-3xl font-bold">{event.title}</h1>
        <p className="capitalize text-muted">{formatDateTime(event.startsAt)} · {event.location}</p>
        <p className="whitespace-pre-line">{event.description}</p>
        <p className="text-sm text-muted">Organisée par {event.organizer.firstName}{event.isOfficial ? " · sortie de l'association" : ""} · {left > 0 ? `${left} place(s) restante(s) sur ${event.capacity}` : "complet"}</p>
        {event.status === "REJECTED" && event.rejectionReason && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">Motif du refus : {event.rejectionReason}</p>}
      </div>

      {/* Inscription */}
      {event.status === "APPROVED" && !past && (
        <div className="card space-y-3">
          {!user ? (
            <p>Connectez-vous pour vous inscrire. <Link href="/inscription" className="text-brand underline">Créer un compte</Link> · <Link href="/connexion" className="text-brand underline">Connexion</Link></p>
          ) : !member ? (
            <p>Votre adhésion n&apos;est pas active. <Link href="/adhesion" className="text-brand underline">Adhérer (15 €/an)</Link> pour vous inscrire.</p>
          ) : !myReg ? (
            <QuickButton action={registerToEvent.bind(null, id) as unknown as (fd: FormData) => Promise<void>} fields={{}} className="btn btn-primary" label={left > 0 ? (event.priceCents > 0 ? `S'inscrire (${formatPrice(event.priceCents)})` : "Je m'inscris") : "Rejoindre la liste d'attente"} />
          ) : (
            <div className="space-y-3">
              <p className="font-semibold">
                {myReg.status === "CONFIRMED" && "✓ Vous êtes inscrite."}
                {myReg.status === "WAITLIST" && "Vous êtes sur liste d'attente : vous serez prévenue dès qu'une place se libère."}
                {myReg.status === "PENDING_PAYMENT" && `Inscription en attente du règlement de ${formatPrice(event.priceCents)}.`}
              </p>
              {myReg.status === "PENDING_PAYMENT" && (
                <QuickButton action={payForEvent.bind(null, id) as unknown as (fd: FormData) => Promise<void>} fields={{}} className="btn btn-primary" label={isMockPayment ? "Payer (simulation)" : "J'ai réglé sur HelloAsso"} />
              )}
              <QuickButton action={cancelRegistration.bind(null, id) as unknown as (fd: FormData) => Promise<void>} fields={{}} label="Me désinscrire" confirm="Confirmer la désinscription ?" />
            </div>
          )}
        </div>
      )}

      {/* WhatsApp */}
      {showWhatsapp && (
        <div className="card border-sage bg-sage-soft">
          <p className="font-semibold text-sage">Groupe WhatsApp de la sortie</p>
          <a href={event.whatsappLink!} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-3">Rejoindre le groupe</a>
          <p className="mt-2 text-xs text-muted">Lien réservé aux inscrites : merci de ne pas le partager.</p>
        </div>
      )}
      {myReg?.status === "CONFIRMED" && !event.whatsappLink && <p className="text-sm text-muted">Le lien du groupe WhatsApp sera ajouté prochainement.</p>}

      {isManager && event.status !== "REJECTED" && (
        <details className="card"><summary className="cursor-pointer font-semibold">Lien du groupe WhatsApp (organisatrice)</summary><div className="mt-3"><WhatsappForm eventId={id} current={event.whatsappLink ?? ""} /></div></details>
      )}

      {member && participants.length > 0 && (
        <div className="card"><p className="font-semibold">Déjà inscrites ({event.registrations.length})</p><p className="mt-1 text-sm text-muted">{event.registrations.map((r) => r.user.firstName).join(", ")}</p></div>
      )}

      {user && (
        <details className="card"><summary className="cursor-pointer text-sm font-semibold text-red-800">Signaler un problème</summary>
          <div className="mt-3"><p className="mb-3 text-sm text-muted">Votre signalement est confidentiel et lu uniquement par l&apos;équipe.</p><ReportForm eventId={id} targets={reportTargets} /></div></details>
      )}
    </div>
  );
}
