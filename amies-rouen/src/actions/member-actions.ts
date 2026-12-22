"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hasActiveMembership, requireUser } from "@/lib/auth";
import { parseParisLocal } from "@/lib/dates";
import { EVENT_CATEGORIES, MEMBERSHIP_PRICE_CENTS, WHATSAPP_PREFIX } from "@/lib/constants";
import { isMockPayment, settlePayment } from "@/lib/payments";
import { promoteWaitlist, seatsTaken } from "@/lib/events";
import type { ActionState } from "@/actions/types";

const refresh = () => revalidatePath("/", "layout");

/* ---------- Adhésion ---------- */

export async function startMembershipPayment(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  let payment = await prisma.payment.findFirst({ where: { userId: user.id, kind: "MEMBERSHIP", status: "PENDING" } });
  if (!payment) {
    payment = await prisma.payment.create({
      data: {
        userId: user.id,
        kind: "MEMBERSHIP",
        amountCents: MEMBERSHIP_PRICE_CENTS,
        method: isMockPayment ? "MOCK" : "HELLOASSO",
      },
    });
  }
  if (isMockPayment) {
    await settlePayment(payment.id);
    refresh();
    redirect("/evenements");
  }
  refresh();
  return { ok: "Merci ! Votre paiement est signalé. L'équipe l'enregistre sous peu et votre adhésion sera activée." };
}

/* ---------- Profil ---------- */

const profileSchema = z.object({
  city: z.string().trim().min(2).max(60),
  bio: z.string().trim().max(500),
  interests: z.string().trim().max(200),
});

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Profil invalide (500 caractères maximum pour la présentation)." };
  await prisma.user.update({ where: { id: user.id }, data: parsed.data });
  refresh();
  return { ok: "Profil enregistré." };
}

/* ---------- Sorties ---------- */

const categories = EVENT_CATEGORIES.map((c) => c.value) as [string, ...string[]];

const proposalSchema = z.object({
  title: z.string().trim().min(4, "Titre trop court").max(80),
  description: z.string().trim().min(20, "Décrivez la sortie en quelques phrases").max(1500),
  category: z.enum(categories),
  location: z.string().trim().min(3, "Indiquez un lieu").max(120),
  startsAt: z.string(),
  capacity: z.coerce.number().int().min(2, "2 places minimum").max(100),
  whatsappLink: z.string().trim().optional(),
});

export async function proposeEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!hasActiveMembership(user)) return { error: "Votre adhésion doit être active pour proposer une sortie." };
  const parsed = proposalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const startsAt = parseParisLocal(d.startsAt);
  if (!startsAt || startsAt.getTime() < Date.now() + 24 * 3600 * 1000) {
    return { error: "La sortie doit avoir lieu dans plus de 24 h." };
  }
  if (d.whatsappLink && !d.whatsappLink.startsWith(WHATSAPP_PREFIX)) {
    return { error: `Le lien WhatsApp doit commencer par ${WHATSAPP_PREFIX}` };
  }

  await prisma.event.create({
    data: {
      title: d.title,
      description: d.description,
      category: d.category,
      location: d.location,
      startsAt,
      capacity: d.capacity,
      whatsappLink: d.whatsappLink || null,
      organizerId: user.id,
      // Les membres ne fixent pas de prix : seuls les ateliers officiels peuvent être payants.
      priceCents: 0,
      status: user.role === "ADMIN" ? "APPROVED" : "PENDING",
    },
  });
  refresh();
  redirect("/mes-sorties?proposee=1");
}

export async function setWhatsappLink(eventId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || (event.organizerId !== user.id && user.role !== "ADMIN")) return { error: "Action non autorisée." };
  const link = String(formData.get("whatsappLink") ?? "").trim();
  if (link && !link.startsWith(WHATSAPP_PREFIX)) return { error: `Le lien doit commencer par ${WHATSAPP_PREFIX}` };
  await prisma.event.update({ where: { id: eventId }, data: { whatsappLink: link || null } });
  refresh();
  return { ok: link ? "Lien WhatsApp enregistré." : "Lien WhatsApp retiré." };
}

export async function registerToEvent(eventId: string): Promise<void> {
  const user = await requireUser();
  if (!hasActiveMembership(user)) redirect("/adhesion");

  await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event || event.status !== "APPROVED" || event.startsAt.getTime() < Date.now()) return;
    if (await tx.registration.findUnique({ where: { eventId_userId: { eventId, userId: user.id } } })) return;

    const full = (await seatsTaken(eventId, tx)) >= event.capacity;
    const status = full ? "WAITLIST" : event.priceCents > 0 ? "PENDING_PAYMENT" : "CONFIRMED";
    await tx.registration.create({ data: { eventId, userId: user.id, status } });
    if (status === "PENDING_PAYMENT") {
      await tx.payment.create({
        data: { userId: user.id, kind: "EVENT", eventId, amountCents: event.priceCents, method: isMockPayment ? "MOCK" : "HELLOASSO" },
      });
    }
  });
  refresh();
}

export async function cancelRegistration(eventId: string): Promise<void> {
  const user = await requireUser();
  await prisma.$transaction(async (tx) => {
    await tx.registration.deleteMany({ where: { eventId, userId: user.id } });
    await tx.payment.deleteMany({ where: { eventId, userId: user.id, kind: "EVENT", status: "PENDING" } });
    await promoteWaitlist(eventId, tx);
  });
  refresh();
}

/** Le membre signale qu'il a réglé un atelier payant (HelloAsso) ; en mode "mock" le paiement est validé directement. */
export async function payForEvent(eventId: string): Promise<void> {
  const user = await requireUser();
  const payment = await prisma.payment.findFirst({
    where: { userId: user.id, eventId, kind: "EVENT", status: "PENDING" },
  });
  if (payment && isMockPayment) await settlePayment(payment.id);
  refresh();
}

/* ---------- Signalement ---------- */

export async function submitReport(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim();
  const targetUserId = String(formData.get("targetUserId") ?? "") || null;
  const eventId = String(formData.get("eventId") ?? "") || null;
  if (reason.length < 10) return { error: "Expliquez la situation en quelques mots (10 caractères minimum)." };
  if (!targetUserId && !eventId) return { error: "Signalement invalide." };
  if (targetUserId === user.id) return { error: "Vous ne pouvez pas vous signaler vous-même." };
  await prisma.report.create({ data: { reporterId: user.id, targetUserId, eventId, reason: reason.slice(0, 1000) } });
  return { ok: "Merci, votre signalement a été transmis à l'équipe. Il reste confidentiel." };
}
