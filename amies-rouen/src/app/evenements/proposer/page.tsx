import { redirect } from "next/navigation";
import { hasActiveMembership, requireUser } from "@/lib/auth";
import { ProposeEventForm } from "@/components/forms-member";

export const metadata = { title: "Proposer une sortie" };

export default async function ProposePage() {
  const user = await requireUser();
  if (!hasActiveMembership(user)) redirect("/adhesion");
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Proposer une sortie</h1>
        <p className="mt-2 text-muted">Votre proposition sera relue par l&apos;équipe avant d&apos;être publiée. Les sorties proposées par les membres sont gratuites.</p>
      </div>
      <div className="card"><ProposeEventForm /></div>
    </div>
  );
}
