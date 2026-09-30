import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StepForm } from "@/components/trainer/step-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth/current-user";
import { getStep } from "@/lib/data/steps";
import { ACTION_TYPE_REGISTRY, type ActionType } from "@/lib/mission-engine/types";

export const metadata: Metadata = { title: "Étape" };

export default async function StepPage({ params }: PageProps<"/app/trainer/missions/[id]/steps/[stepId]">) {
  const { id, stepId } = await params;
  const { user, membership } = await requirePermission("mission:create");
  const step = await getStep({ organizationId: membership.organizationId, userId: user.id }, stepId);
  if (!step || step.missionId !== id) notFound();

  const definition = ACTION_TYPE_REGISTRY[step.stepType as ActionType];
  const locked = step.mission.status === "PUBLISHED";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href={`/app/trainer/missions/${id}#section-etapes`} className="text-sm text-text-muted hover:text-text">
          ← {step.mission.title}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="h1">{step.title}</h1>
          <Badge tone="accent">{definition?.label ?? step.stepType}</Badge>
          <code className="mono-num text-xs text-text-muted">{step.key}</code>
          {step.isLocked && <Badge tone="signal">verrouillée</Badge>}
        </div>
        {definition && <p className="mt-2 text-sm text-text-secondary">{definition.description}</p>}
      </div>

      {locked && (
        <Alert tone="warning" title="Mission publiée : étape figée">
          Repassez la mission en brouillon pour modifier cette étape.
        </Alert>
      )}

      <Card className="p-6">
        <StepForm
          missionId={id}
          locked={locked}
          step={{
            id: step.id,
            title: step.title,
            stepType: step.stepType,
            objective: step.objective,
            context: step.context,
            instruction: step.instruction,
            estimatedMinutes: step.estimatedMinutes,
            maxScore: step.maxScore,
            isOptional: step.isOptional,
            successCriteria: step.successCriteria,
            feedbackSuccess: step.feedbackSuccess,
            feedbackPartial: step.feedbackPartial,
            feedbackFailure: step.feedbackFailure,
          }}
        />
      </Card>

      <Card variant="inset" className="p-5">
        <h2 className="h3">Contenu de l&apos;étape</h2>
        <ul className="mt-3 grid gap-2 text-sm text-text-secondary sm:grid-cols-3">
          <li>
            <span className="mono-num text-text">{step._count.tasks}</span> tâche{step._count.tasks > 1 ? "s" : ""}
          </li>
          <li>
            <span className="mono-num text-text">{step._count.decisions}</span> décision{step._count.decisions > 1 ? "s" : ""}
          </li>
          <li>
            <span className="mono-num text-text">{step._count.deliverables}</span> livrable{step._count.deliverables > 1 ? "s" : ""}
          </li>
        </ul>
        <p className="mt-3 text-sm text-text-muted">
          Les tâches arrivent en phase 6, les décisions et conséquences en phase 7, les ressources et données en phase 8, les livrables en phase 9.
        </p>
      </Card>
    </div>
  );
}
