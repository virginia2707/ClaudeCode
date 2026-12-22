import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hasActiveMembership } from "@/lib/auth";
import { EVENT_CATEGORIES, categoryLabel } from "@/lib/constants";
import { formatDateTime, formatPrice } from "@/lib/dates";
import { seatsTaken } from "@/lib/events";

export const metadata = { title: "Les sorties" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ categorie?: string }> }) {
  const { categorie } = await searchParams;
  const user = await getCurrentUser();
  const events = await prisma.event.findMany({
    where: {
      status: "APPROVED",
      startsAt: { gt: new Date() },
      ...(categorie && EVENT_CATEGORIES.some((c) => c.value === categorie) ? { category: categorie } : {}),
    },
    include: { organizer: { select: { firstName: true } } },
    orderBy: { startsAt: "asc" },
  });
  const taken = await Promise.all(events.map((e) => seatsTaken(e.id)));
  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-sm font-medium ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-brand-soft"}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Les prochaines sorties</h1>
        {user && hasActiveMembership(user) && <Link href="/evenements/proposer" className="btn btn-primary">Proposer une sortie</Link>}
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Filtrer par catégorie">
        <Link href="/evenements" className={chip(!categorie)}>Toutes</Link>
        {EVENT_CATEGORIES.map((c) => <Link key={c.value} href={`/evenements?categorie=${c.value}`} className={chip(categorie === c.value)}>{c.label}</Link>)}
      </div>

      {events.length === 0 ? (
        <p className="card text-muted">Aucune sortie à venir pour le moment. Revenez bientôt ou proposez la vôtre !</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {events.map((e, i) => {
            const left = e.capacity - taken[i];
            return (
              <li key={e.id}>
                <Link href={`/evenements/${e.id}`} className="card block h-full transition hover:border-brand">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip">{categoryLabel(e.category)}</span>
                    <span className={`chip ${e.priceCents > 0 ? "" : "chip-sage"}`}>{formatPrice(e.priceCents)}</span>
                  </div>
                  <h2 className="mt-3 text-lg font-semibold">{e.title}</h2>
                  <p className="mt-1 text-sm capitalize text-muted">{formatDateTime(e.startsAt)}</p>
                  <p className="text-sm text-muted">{e.location}</p>
                  <p className="mt-3 text-sm">{left > 0 ? `${left} place${left > 1 ? "s" : ""} restante${left > 1 ? "s" : ""}` : "Complet · liste d'attente"} · par {e.organizer.firstName}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
