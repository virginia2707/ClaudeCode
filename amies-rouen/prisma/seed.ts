import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin1234!";
  const admin = await prisma.user.upsert({
    where: { email: "admin@amies-rouen.test" },
    update: {},
    create: { firstName: "Équipe", email: "admin@amies-rouen.test", passwordHash: await bcrypt.hash(adminPassword, 10), birthDate: new Date("1985-01-01"), role: "ADMIN" },
  });

  const nextYear = new Date(); nextYear.setUTCFullYear(nextYear.getUTCFullYear() + 1);
  const member = await prisma.user.upsert({
    where: { email: "camille@amies-rouen.test" },
    update: {},
    create: { firstName: "Camille", email: "camille@amies-rouen.test", passwordHash: await bcrypt.hash("Camille1234!", 10), birthDate: new Date("1995-05-12"), membershipEndsAt: nextYear, bio: "Fan de balades et de jeux de société.", interests: "balade, jeux" },
  });

  if ((await prisma.event.count()) === 0) {
    const inDays = (d: number, h: number) => { const x = new Date(); x.setUTCDate(x.getUTCDate() + d); x.setUTCHours(h, 0, 0, 0); return x; };
    await prisma.event.createMany({
      data: [
        { title: "Café de bienvenue", description: "Premier rendez-vous pour se rencontrer autour d'un café et présenter l'association. Tout le monde est la bienvenue !", category: "cafe", location: "Place du Vieux-Marché, Rouen", startsAt: inDays(7, 16), capacity: 12, organizerId: admin.id, isOfficial: true, status: "APPROVED" },
        { title: "Atelier créatif : carnets reliés", description: "Atelier de reliure japonaise animé par une intervenante. Matériel fourni.", category: "atelier", location: "Maison des associations, Rouen", startsAt: inDays(14, 17), capacity: 10, priceCents: 1200, organizerId: admin.id, isOfficial: true, status: "APPROVED" },
        { title: "Balade sur les quais de Seine", description: "Marche tranquille d'environ 2 h, puis pause gourmande. Prévoir de bonnes chaussures.", category: "balade", location: "Quai Jean Moulin, Rouen", startsAt: inDays(10, 9), capacity: 15, organizerId: member.id, status: "PENDING" },
      ],
    });
  }
  console.log("Seed terminé. Admin : admin@amies-rouen.test / mot de passe SEED_ADMIN_PASSWORD. Membre : camille@amies-rouen.test / Camille1234!");
}

main().finally(() => prisma.$disconnect());
