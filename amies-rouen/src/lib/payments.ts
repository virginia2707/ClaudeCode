import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { promoteWaitlist } from "@/lib/events";

export const PAYMENT_PROVIDER = process.env.PAYMENT_PROVIDER ?? "manual";
export const isMockPayment = PAYMENT_PROVIDER === "mock";

/** Prolonge l'adhésion d'un an. Si elle est encore active, la prolongation s'ajoute à la date de fin. */
export function nextMembershipEnd(current: Date | null, from = new Date()) {
  const base = current && current.getTime() > from.getTime() ? current : from;
  const end = new Date(base);
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  return end;
}

/** Marque un paiement comme réglé et applique ses effets (adhésion ou inscription confirmée). */
export async function settlePayment(paymentId: string) {
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.status === "PAID") return;
    await tx.payment.update({ where: { id: paymentId }, data: { status: "PAID", paidAt: new Date() } });

    if (payment.kind === "MEMBERSHIP") {
      const user = await tx.user.findUniqueOrThrow({ where: { id: payment.userId } });
      await tx.user.update({
        where: { id: user.id },
        data: { membershipEndsAt: nextMembershipEnd(user.membershipEndsAt) },
      });
    } else if (payment.kind === "EVENT" && payment.eventId) {
      await tx.registration.updateMany({
        where: { eventId: payment.eventId, userId: payment.userId, status: "PENDING_PAYMENT" },
        data: { status: "CONFIRMED" },
      });
    }
  });
}

export { promoteWaitlist };
