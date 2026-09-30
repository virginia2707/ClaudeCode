"use client";

import { useActionState } from "react";
import { publishMissionAction, unpublishMissionAction } from "@/actions/step-actions";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";

type Issue = { code: string; message: string; anchor?: string };

export function PublishPanel({ missionId, status, issues }: { missionId: string; status: string; issues: Issue[] }) {
  const [publishState, publish] = useActionState(publishMissionAction, undefined);
  const [unpublishState, unpublish] = useActionState(unpublishMissionAction, undefined);
  const state = publishState ?? unpublishState;

  if (status === "PUBLISHED") {
    return (
      <div className="space-y-3">
        <Alert tone="success" title="Mission publiée">
          Elle peut être jouée dans une session. Pour la modifier, repassez-la en brouillon : les sessions en cours continueront sur la version qu&apos;elles ont
          commencée.
        </Alert>
        {state?.error && <Alert tone="danger" live>{state.error}</Alert>}
        {state?.success && <Alert tone="success" live>{state.success}</Alert>}
        <form action={unpublish}>
          <input type="hidden" name="missionId" value={missionId} />
          <SubmitButton variant="secondary" pendingLabel="Retour au brouillon…">
            Repasser en brouillon
          </SubmitButton>
        </form>
      </div>
    );
  }

  if (issues.length > 0) {
    return (
      <div className="space-y-3">
        <Alert tone="warning" title={`${issues.length} point${issues.length > 1 ? "s" : ""} à régler avant publication`}>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {issues.map((issue) => (
              <li key={`${issue.code}-${issue.message}`}>
                {issue.message}
                {issue.anchor && (
                  <>
                    {" "}
                    {/* Toujours souligné : dans un bloc de texte, la couleur
                        seule ne suffit pas à signaler un lien. */}
                    <a href={`#${issue.anchor}`} className="text-accent underline underline-offset-4">
                      Corriger
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </Alert>
        {state?.error && <Alert tone="danger" live>{state.error}</Alert>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Alert tone="success" title="Tout est prêt">
        La mission contient un briefing, un rôle, des compétences et au moins une étape jouable. Vous pouvez la publier.
      </Alert>
      {state?.error && <Alert tone="danger" live>{state.error}</Alert>}
      {state?.success && <Alert tone="success" live>{state.success}</Alert>}
      <form action={publish}>
        <input type="hidden" name="missionId" value={missionId} />
        <SubmitButton size="lg" pendingLabel="Publication…">
          Publier la mission
        </SubmitButton>
      </form>
    </div>
  );
}
