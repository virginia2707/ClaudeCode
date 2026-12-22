"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { ageFromBirthDate } from "@/lib/dates";
import { MINIMUM_AGE } from "@/lib/constants";
import type { ActionState } from "@/actions/types";

const registerSchema = z.object({
  firstName: z.string().trim().min(2, "Prénom trop court").max(40),
  email: z.string().trim().toLowerCase().email("E-mail invalide"),
  password: z.string().min(8, "8 caractères minimum"),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de naissance invalide"),
  city: z.string().trim().min(2).max(60),
  charter: z.literal("on", { error: "Vous devez accepter la charte et les statuts" }),
});

export async function register(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { firstName, email, password, birthDate, city } = parsed.data;

  const birth = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return { error: "Date de naissance invalide" };
  if (ageFromBirthDate(birth) < MINIMUM_AGE) {
    return { error: `L'inscription est réservée aux personnes majeures (${MINIMUM_AGE} ans et plus).` };
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Un compte existe déjà avec cet e-mail." };
  }

  const user = await prisma.user.create({
    data: { firstName, email, birthDate: birth, city, passwordHash: await hashPassword(password) },
  });
  await createSession(user.id);
  redirect("/adhesion");
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "E-mail ou mot de passe incorrect." };
  }
  if (user.status === "BANNED") return { error: "Ce compte a été suspendu par l'association." };
  await createSession(user.id);
  redirect(user.role === "ADMIN" ? "/admin" : "/evenements");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
