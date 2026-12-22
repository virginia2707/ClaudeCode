import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { APP_NAME, APP_TAGLINE, MEMBERSHIP_PRICE_CENTS } from "@/lib/constants";

const steps = [
  ["1", "Je m'inscris", "Un compte en 2 minutes, avec la charte de l'association."],
  ["2", "J'adhère (15 € / an)", "Seule participation demandée : le reste des sorties est gratuit."],
  ["3", "Je choisis une sortie", "Café, balade, jeux, culture… ou je propose la mienne."],
  ["4", "Je rejoins le groupe", "Chaque sortie a son groupe WhatsApp pour s'organiser."],
];

export default async function Home() {
  const user = await getCurrentUser();
  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-brand-soft px-6 py-12 text-center sm:px-12">
        <p className="chip mb-4">Association · Rouen · Femmes majeures</p>
        <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl">
          Des amitiés vraies,<br />une sortie à la fois.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">{APP_NAME} réunit les Rouennaises pour se rencontrer simplement : cafés, balades, ateliers, soirées jeux.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {user ? (
            <Link href="/evenements" className="btn btn-primary">Voir les sorties</Link>
          ) : (
            <>
              <Link href="/inscription" className="btn btn-primary">Rejoindre l&apos;association</Link>
              <Link href="/evenements" className="btn btn-ghost">Découvrir les sorties</Link>
            </>
          )}
        </div>
        <p className="mt-4 text-sm text-muted">{APP_TAGLINE} · adhésion {MEMBERSHIP_PRICE_CENTS / 100} € par an</p>
      </section>

      <section>
        <h2 className="font-display mb-6 text-2xl font-bold">Comment ça marche</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([n, t, d]) => (
            <li key={n} className="card">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white font-bold">{n}</span>
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Un espace bienveillant", "Charte de bonne conduite, signalement en un clic, et exclusion en cas de doute."],
          ["Vos idées comptent", "Toute adhérente peut proposer une sortie. L'équipe la valide avant publication."],
          ["Simple et mobile", "Installez l'application sur votre téléphone depuis le navigateur."],
        ].map(([t, d]) => (
          <div key={t} className="card">
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
