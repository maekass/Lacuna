import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import {
  DATASET_SCOPE_LABELS,
  type DatasetScope,
} from "@/lib/data/medBiotechFilters";
import {
  type VerifiedDealLink,
  workspaceDealLinks,
} from "@/lib/deals/verifiedDealLinks";

/** A neighboring dossier in the same workspace. */
export interface DossierStep {
  id: string;
  href: string;
  title: string;
  announcedLabel: string;
}

/**
 * Where one verified deal sits in its workspace, newest announcement first.
 * Medicine and biotech is checked before consumer health.
 */
export interface DossierPlace {
  scope: DatasetScope;
  scopeLabel: string;
  /** 1-based. Position 1 is the newest announcement in the workspace. */
  position: number;
  total: number;
  newer: DossierStep | null;
  older: DossierStep | null;
  /** Workspace list that contains this dossier. */
  listHref: string;
}

const LIST_HREF: Readonly<Record<DatasetScope, string>> = {
  med_biotech: "/deals#verified-transactions",
  consumer_health: "/consumer#transactions",
};

const SCOPES: readonly DatasetScope[] = ["med_biotech", "consumer_health"];

function step(link: VerifiedDealLink): DossierStep {
  return {
    id: link.id,
    href: link.href,
    title: link.title,
    announcedLabel: link.announcedLabel,
  };
}

/**
 * Place a deal among the verified rows of its workspace.
 * Returns null when the id is in neither workspace.
 */
export function dossierPlace(
  dataset: VerifiedDataset,
  dealId: string,
): DossierPlace | null {
  for (const scope of SCOPES) {
    const links = workspaceDealLinks(dataset, scope);
    const index = links.findIndex((link) => link.id === dealId);
    if (index === -1) continue;
    const newerLink = index > 0 ? links[index - 1] : undefined;
    const olderLink = index < links.length - 1 ? links[index + 1] : undefined;
    return {
      scope,
      scopeLabel: DATASET_SCOPE_LABELS[scope],
      position: index + 1,
      total: links.length,
      newer: newerLink ? step(newerLink) : null,
      older: olderLink ? step(olderLink) : null,
      listHref: LIST_HREF[scope],
    };
  }
  return null;
}
