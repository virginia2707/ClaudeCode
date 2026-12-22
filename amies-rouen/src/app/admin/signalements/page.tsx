import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/dates";
import { QuickButton } from "@/components/action-form";
import { resolveReport } from "@/actions/admin-actions";

export const metadata = { title: "Admin · Signalements" };

export default async function AdminReports() {
  const [open, closed, logs] = await Promise.all([
    prisma.report.findMany({ where: { status: "OPEN" }, include: { reporter: true, target: true, event: true }, orderBy: { createdAt: "asc" } }),
    prisma.report.findMany({ where: { status: { not: "OPEN" } }, include: { target: true }, orderBy: { resolvedAt: "desc" }, take: 15 }),
    prisma.moderationLog.findMany({ include: { admin: true, target: true }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-bold">Signalements</h1>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Ouverts ({open.length})</h2>
        {open.length === 0 && <p className="text-muted">Aucun signalement en attente.</p>}
        {open.map((r) => (
          <div key={r.id} className="card space-y-2">
            <p className="text-sm text-muted">{formatDate(r.createdAt)} · par {r.reporter.firstName} ({r.reporter.email})</p>
            <p><strong>Concerne :</strong> {r.target ? `${r.target.firstName} (${r.target.email})${r.target.status === "BANNED" ? " — déjà bannie" : ""}` : "la sortie"}{r.event ? ` · sortie « ${r.event.title} »` : ""}</p>
            <p className="whitespace-pre-line rounded-xl bg-paper p-3 text-sm">{r.reason}</p>
            <div className="flex flex-wrap gap-2">
              {r.target && r.target.status !== "BANNED" && <QuickButton action={resolveReport} fields={{ reportId: r.id, decision: "BAN" }} label="Bannir la personne" className="btn btn-danger btn-sm" confirm="Bannir ce compte ?" />}
              <QuickButton action={resolveReport} fields={{ reportId: r.id, decision: "DISMISS" }} label="Classer sans suite" />
            </div>
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Historique de modération</h2>
        <ul className="space-y-1 text-sm">
          {logs.map((l) => <li key={l.id} className="text-muted">{formatDate(l.createdAt)} · {l.action} · {l.target?.firstName ?? "—"} · par {l.admin.firstName}{l.note ? ` · ${l.note}` : ""}</li>)}
          {logs.length === 0 && <li className="text-muted">Aucune action pour l&apos;instant.</li>}
        </ul>
        {closed.length > 0 && <p className="pt-2 text-xs text-muted">{closed.length} signalement(s) traité(s) récemment.</p>}
      </section>
    </div>
  );
}
