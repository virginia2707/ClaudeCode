"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { parseParisLocal } from "@/lib/dates";
import { EVENT_CATEGORIES, WHATSAPP_PREFIX } from "@/lib/constants";
import { promoteWaitlist } from "@/lib/events";
import { settlePayment } from "@/lib/payments";
import type { ActionState } from "@/actions/types";

const refresh = () => revalidatePath("/", "layout");
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/* ---------- Sorties ---------- */

export async function approveEvent(formData: FormData): Promise<void> {
  await requireAdmin();
  await prisma.event.updateMany({
    where: { id: str(formData, "eventId"), status: "PENDING" },
    data: { status: "APPROVED", rejectionReason: null },
  });
  refresh();
}

export async function rejectEvent(formData: FormData): Promise<void> {
  await requireAdmin();
  const reason = str(formData, "reason") || "Sortie non retenue par l'équipe.";
  await prisma.event.updateMany({
    where: { id: str(formData, "eventId"), status: "PENDING" },
    data: { status: "REJECTED", rejectionReason: reason.slice(0, 300) },
  });
  refresh();
}

export async function cancelEvent(formData: FormData): Promise<void> {
  await requireAdmin();
  await prisma.event.update({ where: { id: str(formData, "eventId") }, data: { status: "CANCELLED" } });
  refresh();
}

const categories = EVENT_CATEGORIES.map((c) => c.value) as [string, ...string[]];
const officialSchema = z.object({
  title: z.string().trim().min(4).max(80),
  description: z.string().trim().min(20, "Description trop courte").max(1500),
  category: z.enum(categories),
  location: z.string().trim().min(3).max(120),
  startsAt: z.string(),
  capacity: z.coerce.number().int().min(2).max(200),
  priceEuros: z.coerce.number().min(0).max(500),
  whatsappLink: z.string().trim().optional(),
});

export async function createOfficialEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = officialSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const startsAt = parseParisLocal(d.startsAt);
  if (!startsAt || startsAt.getTime() < Date.now()) return { error: "La date doit être dans le futur." };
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
      priceCents: Math.round(d.priceEuros * 100),
      whatsappLink: d.whatsappLink || null,
      organizerId: admin.id,
      isOfficial: true,
      status: "APPROVED",
    },
  });
  refresh();
  redirect("/admin/evenements");
}

/* ---------- Paiements ---------- */

export async function confirmPayment(formData: FormData): Promise<void> {
  await requireAdmin();
  await settlePayment(str(formData, "paymentId"));
  refresh();
}

/* ---------- Modération ---------- */

async function banUserById(adminId: string, userId: string, reason: string) {
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.role === "ADMIN" || target.status === "BANNED") return;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status: "BANNED", banReason: reason } });
    // Retire la personne des sorties à venir et libère ses places.
    const regs = await tx.registration.findMany({ where: { userId, event: { startsAt: { gt: new Date() } } } });
    await tx.registration.deleteMany({ where: { id: { in: regs.map((r) => r.id) } } });
    for (const eventId of new Set(regs.map((r) => r.eventId))) await promoteWaitlist(eventId, tx);
    // Ses propositions en attente sont refusées ; les sorties déjà validées sont annulées.
    await tx.event.updateMany({ where: { organizerId: userId, status: "PENDING" }, data: { status: "REJECTED", rejectionReason: "Compte suspendu" } });
    await tx.event.updateMany({ where: { organizerId: userId, status: "APPROVED", startsAt: { gt: new Date() } }, data: { status: "CANCELLED" } });
    await tx.moderationLog.create({ data: { adminId, targetUserId: userId, action: "BAN", note: reason } });
  });
}

export async function banUser(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  await banUserById(admin.id, str(formData, "userId"), str(formData, "reason") || "Décision de l'équipe");
  refresh();
}

export async function unbanUser(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = str(formData, "userId");
  await prisma.user.update({ where: { id: userId }, data: { status: "ACTIVE", banReason: null } });
  await prisma.moderationLog.create({ data: { adminId: admin.id, targetUserId: userId, action: "UNBAN", note: "" } });
  refresh();
}

export async function resolveReport(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const reportId = str(formData, "reportId");
  const decision = str(formData, "decision");
  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report || report.status !== "OPEN") return;

  if (decision === "BAN" && report.targetUserId) {
    await banUserById(admin.id, report.targetUserId, `Signalement : ${report.reason.slice(0, 200)}`);
  }
  await prisma.report.update({
    where: { id: reportId },
    data: {
      status: decision === "BAN" ? "ACTIONED" : "DISMISSED",
      resolution: decision === "BAN" ? "Compte banni" : "Classé sans suite",
      resolvedAt: new Date(),
    },
  });
  await prisma.moderationLog.create({
    data: { adminId: admin.id, targetUserId: report.targetUserId, action: decision === "BAN" ? "REPORT_BAN" : "REPORT_DISMISS", note: report.reason.slice(0, 200) },
  });
  refresh();
}
