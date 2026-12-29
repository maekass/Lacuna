/** Mission alignment checks applied to every acquisition request. */

import type { Objective, ParsedRequest } from "./contracts";
import { AcquisitionError } from "./errors";

export const CONSUMER_HEALTH_TERMS =
  /\b(wellness|lifestyle|supplement brand|skin\s?care|cosmetics(?![- ]free)|fitness app|tracking app|gummies|dietary supplements?|self[- ]care|influencer|diet plan|consumer wellness|fertility tracker app)\b/i;

const OFF_TOPIC_TARGETS =
  /\b(hunting|fishing licen[sc]e|parking permit|lottery|gambling|food safety|food recalls?|outbreaks of foodborne|automotive|automobile|cryptocurrency|tobacco products?|animal veterinary|veterinary)\b/i;

/** Sources the precision-medicine review excluded from acquisition scope. */
const EXCLUDED_TARGETS =
  /\b(DEN240045|FamilyWell|Flo Health|Midi Health|Pomelo Care|Teal Health|Evvy)\b/i;

/** Clinical designs that legitimately mention lifestyle interventions. */
const CLINICAL_CONTEXT =
  /\b(trials?|stud(y|ies)|NCT\d{8}|comparator|control arm|intervention|endpoint)\b/i;
const CLINICAL_OBJECTIVES: readonly Objective[] = [
  "precision_medicine",
  "clinical_evidence",
];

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
  const screened = (text: string) =>
    CLINICAL_OBJECTIVES.includes(request.objective) &&
      !/\b(brand|marketing|consumer|app|product launch)\b/i.test(text) &&
      CLINICAL_CONTEXT.test(`${request.materiality} ${target}`)
      ? CONSUMER_HEALTH_TERMS.test(
        text.replace(/\b(lifestyle|wellness)\b/gi, ""),
      )
      : CONSUMER_HEALTH_TERMS.test(text);
  const consumer = request.objective === "consumer_health" ||
    screened(request.materiality) || screened(target);
  if (
    OFF_TOPIC_TARGETS.test(target) ||
    OFF_TOPIC_TARGETS.test(request.materiality) ||
    /\bundeclared (milk|peanuts?|eggs?|soy|wheat|nuts?)\b/i.test(
      `${target} ${request.materiality}`,
    )
  ) {
    return { aligned: false, reason: "Target is outside healthcare evidence" };
  }
  if (
    request.objective === "precision_medicine" &&
    EXCLUDED_TARGETS.test(`${target} ${request.materiality}`)
  ) {
    return {
      aligned: false,
      reason: "Target is excluded from the precision-medicine review scope",
    };
  }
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
