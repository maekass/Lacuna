import { currentStatus } from "@/lib/data/lacunaDataset/dealLifecycle";
import {
  getDealAnnotation,
  toLacunaDeal,
  type VerifiedAcquisitionLike,
} from "@/lib/data/lacunaDataset/fromVerified";
import type {
  DealScope,
  DealStatus,
  StatusTransition,
} from "@/lib/data/lacunaDataset/types";
import { formatDealDate } from "./formatDealDate";

export type TransactionKind =
  | "company"
  | "merger"
  | "asset"
  | "investment"
  | "other";

export interface DealClassificationInput extends VerifiedAcquisitionLike {
  readonly dealType: string;
}

export interface DealClassification {
  readonly scope: DealScope;
  readonly scopeLabel: string;
  readonly scopeDetail: string;
  readonly status: DealStatus;
  readonly statusLabel: string;
  readonly statusDetail: string;
  readonly statusTransition: StatusTransition;
  readonly kind: TransactionKind;
  readonly kindLabel: string;
  readonly kindDetail: string;
}

const STATUS_LABELS: Readonly<Record<DealStatus, string>> = {
  rumored: "Unconfirmed",
  announced: "Announced, close not recorded",
  pending_regulatory: "Pending close",
  completed: "Closed",
  terminated: "Terminated",
  abandoned: "Abandoned",
};

const KINDS: Readonly<
  Record<string, { kind: TransactionKind; label: string; detail: string }>
> = {
  "Acquisition": {
    kind: "company",
    label: "Company acquisition",
    detail: "The buyer acquires the company itself.",
  },
  "Merger": {
    kind: "merger",
    label: "Merger",
    detail: "The companies combine into one business.",
  },
  "Asset Acquisition": {
    kind: "asset",
    label: "Asset purchase",
    detail: "The buyer acquires select assets, products, or rights.",
  },
  "License/Asset Acquisition": {
    kind: "asset",
    label: "License and asset purchase",
    detail: "The buyer licenses or acquires select products and assets.",
  },
  "Strategic Investment": {
    kind: "investment",
    label: "Strategic investment",
    detail: "A strategic stake or partnership. Control does not change hands.",
  },
};

function statusDetail(
  deal: DealClassificationInput,
  transition: StatusTransition,
): string {
  const asOf = `Recorded ${formatDealDate(transition.statusAsOf)}: ${
    transition.statusSource.replace(/\.$/, "")
  }.`;
  switch (transition.status) {
    case "pending_regulatory":
      return `Not yet closed. Excluded from completed-deal totals. ${asOf}`;
    case "terminated":
    case "abandoned":
      return `Excluded from completed-deal totals. ${asOf}`;
    case "completed":
      return deal.closedDate
        ? `Closed ${formatDealDate(deal.closedDate)}.`
        : `Close day is not recorded. ${asOf}`;
    case "rumored":
    case "announced":
      return `Excluded from completed-deal totals. ${asOf}`;
  }
}

/**
 * Scope, lifecycle status, and transaction kind for one verified deal.
 * Reads the curated annotation sidecar and stores no estimates.
 */
export function classifyDeal(
  deal: DealClassificationInput,
): DealClassification {
  const row = toLacunaDeal(deal, getDealAnnotation(deal.id));
  const transition = row.statusHistory[row.statusHistory.length - 1]!;
  const status = currentStatus(row);
  const kind = KINDS[deal.dealType.trim()] ?? {
    kind: "other" as const,
    label: deal.dealType,
    detail: "Transaction kind as recorded in the curated file.",
  };
  const adjacency = row.scope === "adjacency";
  return {
    scope: row.scope,
    scopeLabel: adjacency ? "Adjacency" : "Core women's health",
    scopeDetail: adjacency
      ? "The target's business is broader than women's health. Excluded from the women's-health-only disclosed total."
      : "The target's main business is women's health.",
    status,
    statusLabel: STATUS_LABELS[status],
    statusDetail: statusDetail(deal, transition),
    statusTransition: transition,
    kind: kind.kind,
    kindLabel: kind.label,
    kindDetail: kind.detail,
  };
}
