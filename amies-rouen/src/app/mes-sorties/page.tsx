import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { EVENT_STATUS_LABEL } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";

export const metadata = { title: "Mes sorties" };
const REG_LABEL: Record<string, string> = { CONFIRMED: "Inscrite", WAITLIST: "Liste d'attente", PENDING_PAYMENT: "Paiement en attente" };

export default async function MyEventsPage({ searchParams }: { searchParams: Promise<{ proposee?: string }> }) {
  const user = await requireUser();
  const { proposee } = await searchParams;
  const [regs, proposed] = await Promise.all([
    prisma.registration.findMany({ where: { userId: user.id }, include: { event: true }, orderBy: { event: { startsAt: "asc" } } }),
    prisma.event.findMany({ where: { organizerId: user.id, isOfficial: false }, orderBy: { createdAt: "desc" } }),
  ]);
  const now = Date.now();
  const upcoming = regs.filter((r) => r.event.startsAt.getTime() >= now && r.event.status === "APPROVED");
  const past = regs.filter((r) => r.event.startsAt.getTime() < now);

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-bold">Mes sorties</h1>
      {proposee && <p className="rounded-xl bg-sage-soft p-4 text-sage">Merci ! Votre proposition a été envoyée à l&apos;équipe pour validation.</p>}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">À venir</h2>
        {upcoming.length === 0 ? <p className="text-muted">Aucune inscription. <Link href="/evenements" className="text-brand underline">Voir les sorties</Link></p> : (
          <ul className="space-y-3">{upcoming.map((r) => (
            <li key={r.id}><Link href={`/evenements/${r.eventId}`} className="card flex flex-wrap items-center justify-between gap-2 hover:border-brand">
              <span><strong>{r.event.title}</strong><br /><span className="text-sm capitalize text-muted">{formatDateTime(r.event.startsAt)}</span></span>
              <span className={`chip ${r.status === "CONFIRMED" ? "chip-sage" : ""}`}>{REG_LABEL[r.status]}</span>
            </Link></li>))}</ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Mes propositions</h2>
        {proposed.length === 0 ? <p className="text-muted">Vous n&apos;avez pas encore proposé de sortie. <Link href="/evenements/proposer" className="text-brand underline">Proposer une sortie</Link></p> : (
          <ul className="space-y-3">{proposed.map((e) => (
            <li key={e.id}><Link href={`/evenements/${e.id}`} className="card flex flex-wrap items-center justify-between gap-2 hover:border-brand">
              <span><strong>{e.title}</strong><br /><span className="text-sm capitalize text-muted">{formatDateTime(e.startsAt)}</span></span>
              <span className={`chip ${e.status === "APPROVED" ? "chip-sage" : e.status === "PENDING" ? "" : "chip-grey"}`}>{EVENT_STATUS_LABEL[e.status]}</span>
            </Link></li>))}</ul>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3"><h2 className="text-xl font-semibold">Passées</h2>
          <ul className="space-y-2 text-sm text-muted">{past.map((r) => <li key={r.id}>{r.event.title} — {formatDateTime(r.event.startsAt)}</li>)}</ul></section>
      )}
    </div>
  );
}
