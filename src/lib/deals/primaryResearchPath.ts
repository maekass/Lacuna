import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import { FEATURED_DEAL_ID } from "./dealTypes";
import { getDealById } from "./getDealById";

export interface PrimaryResearchPath {
  readonly ready: boolean;
  readonly href: string;
  readonly dealId: string;
  readonly acquirerName?: string;
  readonly targetName?: string;
  readonly announcedDate?: string;
  readonly caveat: string;
  readonly blocker?: string;
}

const CAVEAT =
  "One curated record with a public citation. It is not a representative or typical deal.";

/**
 * Homepage path into a real curated deal.
 * Returns a blocker instead of a path when the pinned record is incomplete.
 */
export function assessPrimaryResearchPath(
  dataset: VerifiedDataset,
): PrimaryResearchPath {
  const href = `/deals/${FEATURED_DEAL_ID}`;
  const deal = getDealById(dataset, FEATURED_DEAL_ID);
  if (!deal) {
    return {
      ready: false,
      href,
      dealId: FEATURED_DEAL_ID,
      caveat: CAVEAT,
      blocker:
        "The pinned example is not in this dataset, so the homepage cannot open a sourced acquisition.",
    };
  }
  const source = deal.acquisition.source.trim();
  const announced = deal.acquisition.announcedDate;
  if (source.length === 0 || !/^\d{4}-\d{2}-\d{2}$/.test(announced)) {
    return {
      ready: false,
      href,
      dealId: FEATURED_DEAL_ID,
      acquirerName: deal.acquisition.acquirerName,
      targetName: deal.acquisition.targetName,
      caveat: CAVEAT,
      blocker:
        "The pinned example is missing a source citation or an announcement date.",
    };
  }
  return {
    ready: true,
    href,
    dealId: deal.acquisition.id,
    acquirerName: deal.acquisition.acquirerName,
    targetName: deal.acquisition.targetName,
    announcedDate: announced,
    caveat: CAVEAT,
  };
}
