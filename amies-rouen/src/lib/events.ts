import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Places occupées : inscriptions confirmées + en attente de paiement. */
export async function seatsTaken(eventId: string, tx: Prisma.TransactionClient | typeof prisma = prisma) {
  return tx.registration.count({ where: { eventId, status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } } });
}

/** Libère les places disponibles en promouvant la liste d'attente (ordre d'inscription). */
export async function promoteWaitlist(eventId: string, tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const event = await tx.event.findUnique({ where: { id: eventId } });
  if (!event || event.status !== "APPROVED") return;
  let free = event.capacity - (await seatsTaken(eventId, tx));
  if (free <= 0) return;
  const waiting = await tx.registration.findMany({
    where: { eventId, status: "WAITLIST" },
    orderBy: { createdAt: "asc" },
    take: free,
  });
  for (const w of waiting) {
    await tx.registration.update({
      where: { id: w.id },
      data: { status: event.priceCents > 0 ? "PENDING_PAYMENT" : "CONFIRMED" },
    });
    free--;
  }
}
