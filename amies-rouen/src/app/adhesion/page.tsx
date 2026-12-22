import Link from "next/link";
import { requireUser, hasActiveMembership } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/dates";
import { MEMBERSHIP_PRICE_CENTS } from "@/lib/constants";
import { isMockPayment } from "@/lib/payments";
import { MembershipForm } from "@/components/forms-member";

export const metadata = { title: "Mon adhésion" };

export default async function MembershipPage() {
  const user = await requireUser();
  const active = hasActiveMembership(user);
  const pending = await prisma.payment.findFirst({ where: { userId: user.id, kind: "MEMBERSHIP", status: "PENDING" } });
  const helloAsso = process.env.HELLOASSO_MEMBERSHIP_URL;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="font-display text-3xl font-bold">Mon adhésion</h1>

      {active && user.role !== "ADMIN" && user.membershipEndsAt && (
        <div className="card border-sage bg-sage-soft">
          <p className="font-semibold text-sage">Adhésion active jusqu&apos;au {formatDate(user.membershipEndsAt)}</p>
          <p className="mt-1 text-sm">Vous pouvez la renouveler à tout moment : l&apos;année s&apos;ajoute à la date de fin actuelle.</p>
        </div>
      )}

      <div className="card space-y-4">
        <p className="text-lg"><strong>{MEMBERSHIP_PRICE_CENTS / 100} € par an</strong>, à compter de la date de paiement. Les sorties sont ensuite gratuites (hors ateliers payants annoncés).</p>

        {isMockPayment ? (
          <>
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Mode démonstration : le paiement est simulé et l&apos;adhésion s&apos;active immédiatement.</p>
            <MembershipForm label={active ? "Renouveler (simulation)" : "Adhérer — 15 € (simulation)"} />
          </>
        ) : pending ? (
          <p className="rounded-xl bg-brand-soft p-3 text-sm">Paiement signalé le {formatDate(pending.createdAt)}. L&apos;équipe l&apos;enregistre dès réception sur HelloAsso et votre adhésion s&apos;activera.</p>
        ) : (
          <>
            {helloAsso ? (
              <a href={helloAsso} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">1. Payer sur HelloAsso</a>
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Le lien de paiement HelloAsso n&apos;est pas encore configuré.</p>
            )}
            <MembershipForm label="2. J'ai payé, prévenir l'équipe" />
          </>
        )}
      </div>

      {!active && <p className="text-sm text-muted">Sans adhésion, vous pouvez consulter les sorties mais pas vous y inscrire. <Link href="/evenements" className="text-brand underline">Voir les sorties</Link></p>}
    </div>
  );
}
