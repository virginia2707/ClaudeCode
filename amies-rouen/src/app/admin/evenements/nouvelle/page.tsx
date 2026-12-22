import { OfficialEventForm } from "@/components/forms-member";

export const metadata = { title: "Admin · Nouvelle sortie" };

export default function NewOfficialEvent() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div><h1 className="font-display text-3xl font-bold">Nouvelle sortie de l&apos;association</h1>
        <p className="mt-2 text-muted">Publiée immédiatement. Indiquez un prix pour un atelier ou workshop payant (0 = gratuit).</p></div>
      <div className="card"><OfficialEventForm /></div>
    </div>
  );
}
