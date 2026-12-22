import { APP_NAME } from "@/lib/constants";

export const metadata = { title: "Charte de bonne conduite" };

export default function CharterPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 leading-relaxed">
      <h1 className="font-display text-3xl font-bold">Charte de bonne conduite</h1>
      <p className="rounded-xl bg-brand-soft p-4 text-sm">Texte provisoire : à faire valider et compléter par l&apos;association (statuts, règlement intérieur) avant l&apos;ouverture.</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>{APP_NAME} est réservée aux femmes majeures. Chaque adhérente s&apos;engage sur l&apos;honneur à respecter ce cadre.</li>
        <li>Respect, bienveillance et discrétion : aucun propos discriminant, harcelant ou commercial.</li>
        <li>Les rencontres sont amicales : aucune démarche de séduction ou de prospection.</li>
        <li>Les informations personnelles des autres membres ne sont jamais partagées en dehors de l&apos;association.</li>
        <li>Les liens des groupes WhatsApp sont réservés aux inscrites à la sortie et ne se transmettent pas.</li>
        <li>En cas de doute ou de signalement, l&apos;équipe peut suspendre un compte sans remboursement de l&apos;adhésion.</li>
        <li>L&apos;adhésion annuelle est de 15 € ; les ateliers éventuels sont annoncés avec leur prix avant inscription.</li>
      </ul>
    </article>
  );
}
