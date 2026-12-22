import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const tab = "rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium hover:bg-brand-soft";
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label="Administration">
        <Link href="/admin" className={tab}>Tableau de bord</Link>
        <Link href="/admin/evenements" className={tab}>Sorties</Link>
        <Link href="/admin/signalements" className={tab}>Signalements</Link>
        <Link href="/admin/paiements" className={tab}>Paiements</Link>
        <Link href="/admin/membres" className={tab}>Membres</Link>
      </nav>
      {children}
    </div>
  );
}
