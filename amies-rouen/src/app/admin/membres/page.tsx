import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/dates";
import { QuickButton } from "@/components/action-form";
import { unbanUser } from "@/actions/admin-actions";
import { BanForm } from "@/components/admin-forms";

export const metadata = { title: "Admin · Membres" };

export default async function AdminMembers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const users = await prisma.user.findMany({
    where: { role: "MEMBER", ...(q ? { OR: [{ firstName: { contains: q } }, { email: { contains: q.toLowerCase() } }] } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Membres</h1>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Rechercher un prénom ou un e-mail" className="field max-w-sm" /><button className="btn btn-ghost">Rechercher</button></form>
      <ul className="space-y-3">
        {users.map((u) => {
          const active = !!u.membershipEndsAt && u.membershipEndsAt > new Date();
          return (
            <li key={u.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{u.firstName} <span className="font-normal text-muted">· {u.email} · {u.city}</span></p>
                <p className="text-sm text-muted">Inscrite le {formatDate(u.createdAt)} · {u.status === "BANNED" ? `bannie (${u.banReason ?? "—"})` : active ? `adhésion jusqu'au ${formatDate(u.membershipEndsAt!)}` : "sans adhésion active"}</p>
              </div>
              {u.status === "BANNED" ? <QuickButton action={unbanUser} fields={{ userId: u.id }} label="Réactiver" /> : <BanForm userId={u.id} />}
            </li>
          );
        })}
        {users.length === 0 && <li className="text-muted">Aucune membre trouvée.</li>}
      </ul>
    </div>
  );
}
