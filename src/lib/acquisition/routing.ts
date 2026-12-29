/** Routing decisions shared by the gateway, the queue and the swarms. */

import type {
  AcquisitionMethod,
  AcquisitionRequest,
  ParsedRequest,
  Swarm,
} from "./contracts";
import { AcquisitionError } from "./errors";
import { sourceKey } from "./ledger";
import { type ResolvedSource, resolveSource } from "./sources";

export type AgentRole = Swarm | "operator";

/** Highest urgency a role may claim unless the operator grants more. */
export const ROLE_PRIORITY: Record<AgentRole, number> = {
  operator: 1,
  scientific_review: 2,
  strategic_advisory: 3,
  dreaming: 6,
  engineering: 6,
  mission_alignment: 6,
};

export const ACQUIRING_ROLES: ReadonlySet<AgentRole> = new Set([
  "scientific_review",
  "strategic_advisory",
  "operator",
]);

/** Failures that are recorded and reported as security incidents. */
export const SECURITY_CODES: ReadonlySet<string> = new Set([
  "unsafe_url",
  "redirect_rejected",
  "unauthorized_agent",
  "access_restricted",
  "provenance_incomplete",
  "source_not_allowed",
  "paid_exposure",
  "prompt_injection",
]);

/** Choose the channel for a request or refuse an undocumented one. */
export function chooseMethod(
  request: ParsedRequest,
  source: ResolvedSource,
  role: AgentRole,
): AcquisitionMethod {
  if (request.gap?.reason === "smoke_test" && role !== "operator") {
    throw new AcquisitionError(
      "unauthorized_agent",
      "Only the operator may run smoke tests",
    );
  }
  if (
    request.channel === "official" ||
    (request.channel === "auto" && source.policy.directApi)
  ) {
    if (!source.policy.directApi) {
      throw new AcquisitionError(
        "source_not_allowed",
        "Source has no direct official interface",
      );
    }
    return "official_api";
  }
  if (!request.gap) {
    throw new AcquisitionError(
      "gap_not_documented",
      "Bright Data acquisition needs a documented gap",
    );
  }
  if (
    source.policy.directApi &&
    request.gap.reason !== "independent_reconciliation"
  ) {
    throw new AcquisitionError(
      "gap_not_documented",
      "Use the official interface for this source",
    );
  }
  return "brightdata_fetch_api";
}

/** Cache and deduplication key for one channel and canonical URL. */
export function cacheKey(method: AcquisitionMethod, url: string): string {
  return sourceKey({ acquisitionMethod: method, canonicalUrl: url });
}

/** Channel a request would use, or null when its target is unusable. */
export function channelOf(
  request: Pick<AcquisitionRequest, "url" | "channel">,
): AcquisitionMethod | null {
  try {
    const source = resolveSource(request.url);
    const channel = request.channel ?? "auto";
    return channel === "brightdata" ||
        (channel === "auto" && !source.policy.directApi)
      ? "brightdata_fetch_api"
      : "official_api";
  } catch {
    return null;
  }
}
