import "server-only";
import { prisma } from "@/lib/prisma";
import { missionInScope, type OrgScope } from "@/lib/data/scope";
import { validateMissionForPublication, type PublicationIssue } from "@/lib/data/publish-rules";

// Accès base pour la publication. Les règles elles-mêmes sont pures et vivent
// dans `publish-rules.ts`, pour être testables sans base ni contexte serveur.

export type { PublicationIssue };

export type MissionForPublication = NonNullable<Awaited<ReturnType<typeof loadMissionForPublication>>>;

async function loadMissionForPublication(scope: OrgScope, missionId: string) {
  return prisma.mission.findFirst({
    where: { id: missionId, organizationId: scope.organizationId },
    include: {
      scenario: true,
      learnerRole: true,
      constraints: true,
      skills: true,
      steps: {
        orderBy: { order: "asc" },
        include: {
          deliverables: { include: { criteria: true } },
          decisions: { include: { options: { include: { outcome: true } } } },
          tasks: true,
        },
      },
    },
  });
}

export async function checkMissionPublication(scope: OrgScope, missionId: string) {
  const mission = await loadMissionForPublication(scope, missionId);
  if (!mission) return null;
  return { mission, issues: validateMissionForPublication(mission) };
}

export async function publishMission(scope: OrgScope, missionId: string) {
  const check = await checkMissionPublication(scope, missionId);
  if (!check) return { published: false as const, issues: [{ code: "NOT_FOUND", message: "Mission introuvable." }] };
  if (check.mission.status === "PUBLISHED") return { published: false as const, issues: [{ code: "ALREADY_PUBLISHED", message: "Cette mission est déjà publiée." }] };
  if (check.issues.length > 0) return { published: false as const, issues: check.issues };

  const mission = await prisma.mission.update({
    where: { id: check.mission.id },
    data: { status: "PUBLISHED", publishedAt: new Date() },
  });
  return { published: true as const, mission, issues: [] as PublicationIssue[] };
}

/** Dépublier ramène la mission en brouillon pour la corriger. */
export async function unpublishMission(scope: OrgScope, missionId: string) {
  const mission = await missionInScope(scope, missionId);
  if (mission.status !== "PUBLISHED") return { unpublished: false as const };
  await prisma.mission.update({ where: { id: mission.id }, data: { status: "DRAFT" } });
  return { unpublished: true as const };
}
