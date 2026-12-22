import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Administration" };

export default async function AdminHome() {
  const now = new Date();
  const [members, active, banned, pendingEvents, openReports, pendingPayments, upcoming] = await Promise.all([
    prisma.user.count({ where: { role: "MEMBER" } }),
    prisma.user.count({ where: { role: "MEMBER", status: "ACTIVE", membershipEndsAt: { gt: now } } }),
    prisma.user.count({ where: { status: "BANNED" } }),
    prisma.event.count({ where: { status: "PENDING" } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.event.count({ where: { status: "APPROVED", startsAt: { gt: now } } }),
  ]);
  const cards: [string, number, string, boolean][] = [
    ["Sorties à valider", pendingEvents, "/admin/evenements", pendingEvents > 0],
    ["Signalements ouverts", openReports, "/admin/signalements", openReports > 0],
    ["Paiements à confirmer", pendingPayments, "/admin/paiements", pendingPayments > 0],
    ["Adhérentes actives", active, "/admin/membres", false],
    ["Inscrites au total", members, "/admin/membres", false],
    ["Sorties à venir", upcoming, "/admin/evenements", false],
    ["Comptes bannis", banned, "/admin/membres", false],
  ];
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold">Tableau de bord</h1>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, n, href, urgent]) => (
          <li key={label}><Link href={href} className={`card block hover:border-brand ${urgent ? "border-brand bg-brand-soft" : ""}`}><p className="text-3xl font-bold">{n}</p><p className="text-sm text-muted">{label}</p></Link></li>
        ))}
      </ul>
    </div>
  );
}
