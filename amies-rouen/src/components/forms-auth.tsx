"use client";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { login, register } from "@/actions/auth-actions";

export function LoginForm() {
  return (
    <ActionForm action={login} submitLabel="Se connecter" buttonClassName="btn btn-primary w-full">
      <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="email" required className="field" /></div>
      <div><label className="label" htmlFor="password">Mot de passe</label><input id="password" name="password" type="password" autoComplete="current-password" required className="field" /></div>
    </ActionForm>
  );
}

export function RegisterForm() {
  return (
    <ActionForm action={register} submitLabel="Créer mon compte" buttonClassName="btn btn-primary w-full">
      <div><label className="label" htmlFor="firstName">Prénom</label><input id="firstName" name="firstName" autoComplete="given-name" required className="field" /></div>
      <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="email" required className="field" /></div>
      <div><label className="label" htmlFor="password">Mot de passe (8 caractères minimum)</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="field" /></div>
      <div><label className="label" htmlFor="birthDate">Date de naissance</label><input id="birthDate" name="birthDate" type="date" required className="field" /><p className="mt-1 text-xs text-muted">Réservé aux personnes majeures. Cette information n&apos;est pas affichée aux autres membres.</p></div>
      <div><label className="label" htmlFor="city">Ville</label><input id="city" name="city" defaultValue="Rouen" required className="field" /></div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="charter" required className="mt-1 h-5 w-5" />
        <span>Je suis une femme majeure et j&apos;accepte la <Link href="/charte" className="text-brand underline">charte</Link> et les statuts de l&apos;association. Je comprends qu&apos;en cas de doute ou de signalement, mon compte peut être suspendu.</span>
      </label>
    </ActionForm>
  );
}
