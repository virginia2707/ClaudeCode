import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { categoryLabel, EVENT_STATUS_LABEL } from "@/lib/constants";
import { formatDateTime, formatPrice } from "@/lib/dates";
import { QuickButton } from "@/components/action-form";
import { approveEvent, cancelEvent } from "@/actions/admin-actions";
import { RejectForm } from "@/components/admin-forms";

export const metadata = { title: "Admin · Sorties" };

export default async function AdminEvents() {
  const [pending, upcoming] = await Promise.all([
    prisma.event.findMany({ where: { status: "PENDING" }, include: { organizer: true }, orderBy: { createdAt: "asc" } }),
    prisma.event.findMany({ where: { status: "APPROVED", startsAt: { gt: new Date() } }, include: { organizer: true, _count: { select: { registrations: true } } }, orderBy: { startsAt: "asc" } }),
  ]);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Sorties</h1>
        <Link href="/admin/evenements/nouvelle" className="btn btn-primary">Créer une sortie / un atelier</Link>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">À valider ({pending.length})</h2>
        {pending.length === 0 && <p className="text-muted">Aucune proposition en attente.</p>}
        {pending.map((e) => (
          <div key={e.id} className="card space-y-3">
            <div className="flex flex-wrap items-center gap-2"><span className="chip">{categoryLabel(e.category)}</span><span className="text-sm text-muted">proposée par {e.organizer.firstName} ({e.organizer.email})</span></div>
            <h3 className="text-lg font-semibold">{e.title}</h3>
            <p className="text-sm capitalize text-muted">{formatDateTime(e.startsAt)} · {e.location} · {e.capacity} places</p>
            <p className="whitespace-pre-line text-sm">{e.description}</p>
            <div className="flex flex-wrap items-start gap-3">
              <QuickButton action={approveEvent} fields={{ eventId: e.id }} label="Valider et publier" className="btn btn-primary btn-sm" />
              <RejectForm eventId={e.id} />
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Publiées à venir ({upcoming.length})</h2>
        {upcoming.map((e) => (
          <div key={e.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div><Link href={`/evenements/${e.id}`} className="font-semibold hover:underline">{e.title}</Link>
              <p className="text-sm capitalize text-muted">{formatDateTime(e.startsAt)} · {e._count.registrations}/{e.capacity} · {formatPrice(e.priceCents)} · {e.isOfficial ? "officielle" : `par ${e.organizer.firstName}`}</p></div>
            <QuickButton action={cancelEvent} fields={{ eventId: e.id }} label="Annuler la sortie" confirm="Annuler cette sortie ? Les inscrites la verront comme annulée." />
          </div>
        ))}
      </section>
      <p className="text-xs text-muted">Statuts : {Object.values(EVENT_STATUS_LABEL).join(" · ")}</p>
    </div>
  );
}
