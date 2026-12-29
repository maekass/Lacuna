/** Mission alignment checks applied to every acquisition request. */

import type { Objective, ParsedRequest } from "./contracts";
import { AcquisitionError } from "./errors";

export const CONSUMER_HEALTH_TERMS =
  /\b(wellness|lifestyle|supplement brand|skincare|cosmetics|fitness app|self[- ]care|influencer|diet plan|consumer wellness|fertility tracker app)\b/i;

export const ALIGNED_OBJECTIVES: readonly Objective[] = [
  "precision_medicine",
  "clinical_evidence",
  "healthcare_investment",
  "diligence",
  "data_assurance",
  "model_evaluation",
];

export interface MissionVerdict {
  aligned: boolean;
  reason: string;
}

/** Judge whether a request serves Lacuna's evidence and diligence objectives. */
export function assessMission(
  request: Pick<ParsedRequest, "objective" | "materiality" | "url">,
  consumerHealthAuthorized = false,
): MissionVerdict {
  let target = request.url;
  try {
    target = decodeURIComponent(request.url).replace(/[-_/+]/g, " ");
  } catch {
    return { aligned: false, reason: "Request target cannot be read" };
  }
  const consumer = request.objective === "consumer_health" ||
    CONSUMER_HEALTH_TERMS.test(request.materiality) ||
    CONSUMER_HEALTH_TERMS.test(target);
  if (consumer) {
    return consumerHealthAuthorized
      ? {
        aligned: true,
        reason: "Consumer-health acquisition was explicitly authorized",
      }
      : {
        aligned: false,
        reason: "Consumer-health acquisition requires explicit authorization",
      };
  }
  if (!ALIGNED_OBJECTIVES.includes(request.objective)) {
    return { aligned: false, reason: "Objective is outside Lacuna's mission" };
  }
  return { aligned: true, reason: "Objective is within Lacuna's mission" };
}

/** Enforce mission alignment. */
export function assertMission(
  request: ParsedRequest,
  consumerHealthAuthorized: boolean,
): void {
  const verdict = assessMission(request, consumerHealthAuthorized);
  if (!verdict.aligned) {
    throw new AcquisitionError("mission_rejected", verdict.reason);
  }
}
