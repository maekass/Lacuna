/**
 * Publication timing for the Biotheranostics dossier.
 * Event dates in the claim text are not source dates. `assessPublicationAt`
 * decides whether the source was public at announcement or completion.
 * Later and undated sources stay visible as current context.
 */
import { assessPublicationAt } from "@/lib/evidenceGraph/temporal";
import type { TemporalEvidenceAssessment } from "@/lib/evidenceGraph/temporal";
import {
  BIOTHERANOSTICS_CLAIMS,
  biotheranosticsSource,
  type DossierClaim,
} from "./biotheranosticsDossier";

/** Deal7 announcement. A Jan 27 filing is not public on this day. */
export const BIOTHERANOSTICS_ANNOUNCED_ON = "2021-01-05";
/** Deal7 completion. Sources published after this day are later evidence. */
export const BIOTHERANOSTICS_COMPLETED_ON = "2021-02-22";

export type DossierEvidenceContext =
  | "available_by_completion"
  | "later_current_context"
  | "publication_date_unknown";

export const DOSSIER_SECTION_TITLES: Record<DossierEvidenceContext, string> = {
  available_by_completion: "Sources public by completion",
  later_current_context: "Later evidence, current context",
  publication_date_unknown: "Publication date unknown",
};

export interface DossierClaimTiming {
  readonly claimId: string;
  readonly sourceId: string;
  readonly atAnnouncement: TemporalEvidenceAssessment;
  readonly atCompletion: TemporalEvidenceAssessment;
  readonly context: DossierEvidenceContext;
}

function contextFor(
  atCompletion: TemporalEvidenceAssessment,
): DossierEvidenceContext {
  if (atCompletion.status === "publication_date_unknown") {
    return "publication_date_unknown";
  }
  if (atCompletion.status === "admissible") return "available_by_completion";
  return "later_current_context";
}

/** Publication assessment of one claim against announcement and completion. */
export function dossierClaimTiming(claim: DossierClaim): DossierClaimTiming {
  const publishedAt = biotheranosticsSource(claim.sourceId).publishedAt ??
    undefined;
  const atAnnouncement = assessPublicationAt(
    publishedAt,
    BIOTHERANOSTICS_ANNOUNCED_ON,
  );
  const atCompletion = assessPublicationAt(
    publishedAt,
    BIOTHERANOSTICS_COMPLETED_ON,
  );
  return {
    claimId: claim.id,
    sourceId: claim.sourceId,
    atAnnouncement,
    atCompletion,
    context: contextFor(atCompletion),
  };
}

export function biotheranosticsClaimTimings(): DossierClaimTiming[] {
  return BIOTHERANOSTICS_CLAIMS.map((claim) => dossierClaimTiming(claim));
}

/**
 * One reader-facing line. Later and undated claims are current context.
 * A source filed after the announcement is not called contemporaneous.
 */
export function dossierClaimContextLabel(timing: DossierClaimTiming): string {
  if (timing.context === "publication_date_unknown") {
    return "Publication date unknown. Current descriptive context, not historical evidence.";
  }
  if (timing.context === "later_current_context") {
    return `Later evidence, current context. ${timing.atCompletion.reason}`;
  }
  if (timing.atAnnouncement.status !== "admissible") {
    return `Not contemporaneous with the announcement. ${timing.atAnnouncement.reason}`;
  }
  return `Public by completion. ${timing.atCompletion.reason}`;
}
