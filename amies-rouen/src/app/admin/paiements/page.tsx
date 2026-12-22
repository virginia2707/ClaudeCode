import { prisma } from "@/lib/prisma";
import { formatDate, formatPrice } from "@/lib/dates";
import { QuickButton } from "@/components/action-form";
import { confirmPayment } from "@/actions/admin-actions";

export const metadata = { title: "Admin · Paiements" };

export default async function AdminPayments() {
  const [pending, paid] = await Promise.all([
    prisma.payment.findMany({ where: { status: "PENDING" }, include: { user: true, event: true }, orderBy: { createdAt: "asc" } }),
    prisma.payment.findMany({ where: { status: "PAID" }, include: { user: true, event: true }, orderBy: { paidAt: "desc" }, take: 20 }),
  ]);
  const label = (p: (typeof pending)[number]) => (p.kind === "MEMBERSHIP" ? "Adhésion annuelle" : `Atelier : ${p.event?.title ?? "—"}`);
  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-bold">Paiements</h1>
      <p className="text-sm text-muted">Vérifiez la réception du paiement dans votre espace HelloAsso avant de confirmer : la confirmation active l&apos;adhésion ou l&apos;inscription.</p>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">À confirmer ({pending.length})</h2>
        {pending.length === 0 && <p className="text-muted">Rien en attente.</p>}
        {pending.map((p) => (
          <div key={p.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-semibold">{p.user.firstName} · {p.user.email}</p><p className="text-sm text-muted">{label(p)} · {formatPrice(p.amountCents)} · déclaré le {formatDate(p.createdAt)}</p></div>
            <QuickButton action={confirmPayment} fields={{ paymentId: p.id }} label="Paiement reçu — confirmer" className="btn btn-primary btn-sm" />
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Derniers paiements confirmés</h2>
        <ul className="space-y-1 text-sm text-muted">{paid.map((p) => <li key={p.id}>{p.paidAt ? formatDate(p.paidAt) : ""} · {p.user.firstName} · {label(p)} · {formatPrice(p.amountCents)} ({p.method === "MOCK" ? "simulé" : "HelloAsso"})</li>)}</ul>
      </section>
    </div>
  );
}
