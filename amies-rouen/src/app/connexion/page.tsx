import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/forms-auth";

export const metadata = { title: "Connexion" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/evenements");
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="font-display text-3xl font-bold">Connexion</h1>
      <div className="card"><LoginForm /></div>
      <p className="text-center text-sm text-muted">Pas encore de compte ? <Link href="/inscription" className="text-brand underline">Rejoindre l&apos;association</Link></p>
    </div>
  );
}
