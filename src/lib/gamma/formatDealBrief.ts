import type { AdjacentNonPeer } from "@/lib/deals/listComparableDeals";
import type { ComparableDealSummary } from "@/lib/deals/dealTypes";
import type { DealDetail } from "@/lib/deals/dealTypes";
import type { DealEmpowermentContext } from "@/lib/deals/empowermentContextForDeal";
import {
  dealDocumentTitle,
  INSUFFICIENT_DISCLOSED_DATA,
  missingConsiderationText,
  recordedConsiderationIsDisclosed,
} from "@/lib/deals/dealDossierCopy";
import type { DealClassification } from "@/lib/deals/dealClassification";
import {
  buildEvidenceLadder,
  type EvidenceLadderResult,
} from "@/lib/deals/evidenceLadder";
import { premiumPercent } from "@/lib/deals/dealTiming";
import type { SourcedLastKnownValuation } from "@/lib/deals/sourcedLastKnownValuation";
import {
  BASIS_NOT_RECORDED,
  ledgerBasisLabel,
  withBasisLabel,
} from "@/lib/data/valueBasisLabel";

export interface DealBriefExtras {
  classification?: DealClassification;
  ladder?: EvidenceLadderResult;
  adjacencyNotPeers?: AdjacentNonPeer[];
  closeDays?: number | null;
  premiumMultiple?: number | null;
  /** Set when the ratio is withheld. The recorded amounts stay in the brief. */
  premiumWithheld?: string;
  targetLastKnownValuation?: SourcedLastKnownValuation | null;
  targetSources?: readonly string[];
  empowerment?: DealEmpowermentContext;
  disclaimer?: string;
}

function formatMillions(value?: number): string {
  return typeof value === "number"
    ? withBasisLabel(`$${value.toLocaleString()}M`, BASIS_NOT_RECORDED)
    : "undisclosed";
}

/**
 * Formats a single verified deal as structured text for copy/download.
 */
export function formatDealBrief(
  deal: DealDetail,
  comparables: ComparableDealSummary[] = [],
  extras: DealBriefExtras = {},
): string {
  const acq = deal.acquisition;
  const ladder = extras.ladder ?? buildEvidenceLadder(deal);
  const lines: string[] = [];

  lines.push(`# ${dealDocumentTitle(deal)}`);
  lines.push("");
  lines.push(`Announced: ${acq.announcedDate}`);
  const terminated = extras.classification?.status === "terminated";
  if (acq.closedDate && !terminated) lines.push(`Closed: ${acq.closedDate}`);
  else if (!terminated) lines.push("Close date: not recorded.");
  if (typeof extras.closeDays === "number") {
    lines.push(`Close speed: ${extras.closeDays} days`);
  }
  lines.push(`Type: ${acq.dealType}`);
  if (extras.classification) {
    const { scopeLabel, statusLabel, kindLabel } = extras.classification;
    lines.push(`Scope: ${scopeLabel}`);
    lines.push(`Close status: ${statusLabel}`);
    lines.push(`Transaction: ${kindLabel}`);
  }
  lines.push(`Target sector: ${deal.target.sector}`);
  if (deal.target.evidenceClass) {
    lines.push(`Evidence class: ${deal.target.evidenceClass}`);
  }
  if (deal.target.hq) lines.push(`Target HQ: ${deal.target.hq}`);
  if (deal.target.founded) lines.push(`Founded: ${deal.target.founded}`);
  lines.push("");

  if (typeof acq.dealValue === "number") {
    lines.push(
      `Deal value: ${
        withBasisLabel(
          `$${acq.dealValue.toLocaleString()}M`,
          BASIS_NOT_RECORDED,
        )
      }`,
    );
    if (acq.dealValueNote) lines.push(`Note: ${acq.dealValueNote}`);
  } else {
    lines.push(`Deal value: ${INSUFFICIENT_DISCLOSED_DATA}.`);
    if (acq.dealValueNote?.trim()) {
      lines.push(`Note: ${missingConsiderationText(acq.dealValueNote)}`);
    }
  }
  if (acq.dealStructure) lines.push(`Structure: ${acq.dealStructure}`);
  if (typeof extras.premiumMultiple === "number") {
    const pct = premiumPercent(extras.premiumMultiple);
    const sign = pct >= 0 ? "+" : "";
    lines.push(
      `Premium: ${sign}${pct.toFixed(0)}% (${
        extras.premiumMultiple.toFixed(2)
      }× ${
        recordedConsiderationIsDisclosed(acq.dealValue, acq.dealValueNote)
          ? "disclosed"
          : "recorded"
      } / pre-deal)`,
    );
  } else if (extras.premiumWithheld) {
    lines.push(`Premium: withheld. ${extras.premiumWithheld}`);
  }
  if (extras.targetLastKnownValuation) {
    lines.push(
      `Last known valuation: ${
        withBasisLabel(
          `$${extras.targetLastKnownValuation.value.toLocaleString()}M`,
          ledgerBasisLabel(deal.target.id, "lastKnownValuation"),
        )
      }`,
    );
    lines.push(
      `Valuation source: ${extras.targetLastKnownValuation.source}`,
    );
  }
  lines.push("");

  if (deal.target.description) {
    lines.push("## Target");
    lines.push(deal.target.description);
    const sources = extras.targetSources ?? deal.target.sources ?? [];
    for (const source of sources) {
      lines.push(`- ${source}`);
    }
    lines.push("");
  }

  if (acq.strategicRationale) {
    lines.push("## Strategic rationale");
    lines.push(
      "Curated copy from the verified dataset — not an 8-K LLM summary.",
    );
    lines.push(acq.strategicRationale);
    lines.push("");
  }

  lines.push("## Evidence ladder");
  for (const run of ladder.runs) {
    const link = run.url ? ` ${run.url}` : "";
    lines.push(`- [${run.label}] ${run.citation}${link}`);
  }
  lines.push("");

  if (ladder.limitations.length > 0) {
    lines.push("## Limitations");
    for (const lim of ladder.limitations) {
      lines.push(`- ${lim}`);
    }
    lines.push("");
  }

  if (comparables.length > 0) {
    lines.push(
      "## Valuation peers (same sector, same type, 0.25×–4× disclosed value)",
    );
    lines.push(
      "A shared evidence class is not proof of comparability. A different class is adjacent context unless a reviewer recorded why.",
    );
    for (const c of comparables.slice(0, 5)) {
      lines.push(
        `- ${c.targetName} → ${c.acquirerName} (${c.announcedDate}, ${
          formatMillions(c.dealValue)
        })`,
      );
    }
    lines.push("");
  }

  const adjacency = extras.adjacencyNotPeers ?? [];
  if (adjacency.length > 0) {
    lines.push("## Same-sector adjacency (not valuation peers)");
    for (const c of adjacency) {
      const why = c.exclusionReason === "different_evidence_class"
        ? "different evidence class — adjacent context"
        : `${c.valueRatio.toFixed(0)}× this deal — clinical adjacency only`;
      lines.push(
        `- ${c.targetName} → ${c.acquirerName} (${
          formatMillions(c.dealValue)
        }, ${why})`,
      );
    }
    lines.push("");
  }

  const empowerment = extras.empowerment;
  if (empowerment?.matchedDimensions.length) {
    lines.push("## Cited empowerment gaps (HLTH 2022, curated mapping)");
    for (const row of empowerment.matchedDimensions) {
      lines.push(`- ${row.label}: ${row.citedValue}`);
    }
    lines.push("");
  }

  lines.push("---");
  if (extras.disclaimer) lines.push(extras.disclaimer);
  lines.push(
    "Educational use only — not investment advice.",
  );

  return lines.join("\n");
}
