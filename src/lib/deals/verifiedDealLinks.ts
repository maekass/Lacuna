import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import {
  applyDatasetScope,
  type DatasetScope,
} from "@/lib/data/medBiotechFilters";
import { formatDealDate } from "./formatDealDate";
import { transactionDocumentTitle } from "./dealDossierCopy";

/** One crawlable row for a verified dossier. No consideration figure. */
export interface VerifiedDealLink {
  id: string;
  href: string;
  title: string;
  announcedDate: string;
  announcedLabel: string;
  /** Close date when the row has one; otherwise the absence is stated. */
  status: string;
}

function closeStatus(closedDate: string | undefined): string {
  if (!closedDate) return "Close date is not recorded.";
  return `Closed ${formatDealDate(closedDate)}`;
}

/**
 * Verified transactions in one workspace, newest announcement first.
 * Uses the same scope filter as the product layout.
 */
export function workspaceDealLinks(
  dataset: VerifiedDataset,
  scope: DatasetScope,
  limit?: number,
): VerifiedDealLink[] {
  const scoped = applyDatasetScope(dataset, scope);
  const links = scoped.acquisitions.map((deal) => ({
    id: deal.id,
    href: `/deals/${deal.id}`,
    title: transactionDocumentTitle(
      deal.targetName,
      deal.acquirerName,
      deal.dealType,
    ),
    announcedDate: deal.announcedDate,
    announcedLabel: formatDealDate(deal.announcedDate),
    status: closeStatus(deal.closedDate),
  }));
  links.sort((a, b) =>
    b.announcedDate.localeCompare(a.announcedDate) ||
    a.id.localeCompare(b.id)
  );
  return typeof limit === "number" ? links.slice(0, limit) : links;
}
