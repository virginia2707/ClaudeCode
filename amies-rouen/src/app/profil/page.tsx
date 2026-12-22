import Link from "next/link";
import { requireUser, hasActiveMembership } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { ProfileForm } from "@/components/forms-member";

export const metadata = { title: "Mon profil" };

export default async function ProfilePage() {
  const user = await requireUser();
  const active = hasActiveMembership(user);
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="font-display text-3xl font-bold">Bonjour {user.firstName}</h1>
      <div className="card">
        <p className="text-sm text-muted">{user.email}</p>
        <p className="mt-2">
          {user.role === "ADMIN" ? "Administratrice" : active ? `Adhésion active jusqu'au ${formatDate(user.membershipEndsAt!)}` : user.membershipEndsAt ? `Adhésion expirée le ${formatDate(user.membershipEndsAt)}` : "Pas encore adhérente"}
        </p>
        {user.role !== "ADMIN" && <Link href="/adhesion" className="btn btn-ghost btn-sm mt-3">{active ? "Renouveler" : "Adhérer"}</Link>}
      </div>
      <div className="card"><ProfileForm city={user.city} bio={user.bio} interests={user.interests} /></div>
    </div>
  );
}
