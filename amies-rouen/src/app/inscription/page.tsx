import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { RegisterForm } from "@/components/forms-auth";

export const metadata = { title: "Inscription" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/evenements");
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Rejoindre l&apos;association</h1>
        <p className="mt-2 text-muted">Création du compte, puis adhésion annuelle de 15 €. Les sorties sont gratuites (hors ateliers).</p>
      </div>
      <div className="card"><RegisterForm /></div>
      <p className="text-center text-sm text-muted">Déjà inscrite ? <Link href="/connexion" className="text-brand underline">Se connecter</Link></p>
    </div>
  );
}
