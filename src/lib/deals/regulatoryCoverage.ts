import {
  isKeyedRegulatoryCitation,
  KEYED_REGULATORY_CITATIONS,
} from "./keyedRegulatoryCitations";
import { pendingRegulatoryKeyCount } from "./regulatoryKeyCandidates";

/** Sentence describing reviewer-keyed NCT and CPT coverage across targets. */
export function regulatoryCoverageSentence(
  acquisitions: readonly { readonly targetId: string }[],
): string {
  const targets = new Set(acquisitions.map((acq) => acq.targetId));
  const keyed = new Set(
    KEYED_REGULATORY_CITATIONS.filter(isKeyedRegulatoryCitation)
      .map((row) => row.targetId)
      .filter((id) => targets.has(id)),
  );
  return `Trials, FDA, and CMS appear on a dossier only after a reviewer keys an NCT or CPT code. ${keyed.size} of ${targets.size} targets are keyed, and ${pendingRegulatoryKeyCount()} candidates await review.`;
}
