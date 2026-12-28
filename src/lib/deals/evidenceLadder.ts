import {
  attributedIssuerRole,
  citationOrigin,
  type CitationParties,
  isIndependentOrigin,
} from "./citationOrigin";
import type { DealDetail } from "./dealTypes";
import {
  inferSourceUrl,
  isEdgarLocatorUrl,
  type SourceUrlKind,
} from "./inferSourceUrl";
import { isResearchHeuristicCitation } from "./researchHeuristicCitation";

export type EvidenceTier = "primary" | "secondary" | "tertiary" | "unknown";

export interface EvidenceRun {
  tier: EvidenceTier;
  label: string;
  citation: string;
  url?: string;
  urlKind?: SourceUrlKind;
}

export interface EvidenceLadderResult {
  runs: EvidenceRun[];
  primaryCount: number;
  secondaryCount: number;
  hasDualSource: boolean;
  /**
   * True when the citations are a filing plus the same issuer's publicity
   * or wire. That is not an independent second author.
   */
  sameIssuerDisclosures: boolean;
  /**
   * True when the buyer and the target are both named, and no recognized
   * outside author is present. Two parties are not one issuer.
   */
  transactionPartyDisclosures: boolean;
  /** True when two or more citations exist but none is a primary filing. */
  pressOnly: boolean;
  priceDisclosed: boolean;
  priceNote?: string;
  limitations: string[];
}

const SEC_PATTERN = /\b(8-k|10-k|10-q|sec edgar|s-4|merger proxy|form 8)\b/i;
const PRESS_PATTERN =
  /\b(press release|newsroom|business wire|globe newswire|pr newswire|fierce|techcrunch|nasdaq)\b/i;

function splitSources(source: string): string[] {
  return source
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function classifyCitation(text: string): EvidenceTier {
  if (SEC_PATTERN.test(text)) return "primary";
  if (PRESS_PATTERN.test(text)) return "secondary";
  if (text.length > 0) return "tertiary";
  return "unknown";
}

function tierLabel(tier: EvidenceTier): string {
  switch (tier) {
    case "primary":
      return "Primary (regulatory / filing)";
    case "secondary":
      return "Secondary (press / IR)";
    case "tertiary":
      return "Tertiary (trade / analyst)";
    default:
      return "Unclassified";
  }
}

function citationKey(text: string): string {
  return text.trim().toLowerCase();
}

export interface CitationIndependence {
  readonly hasDualSource: boolean;
  readonly sameIssuerDisclosures: boolean;
  readonly transactionPartyDisclosures: boolean;
}

/**
 * Dual-source means a primary filing plus a recognized author who is not
 * the acquirer, the target, or a wire of their announcement. Tier labels
 * and SEC hosting do not establish that author. Two wires of the same
 * announcement do not qualify. Research/affinity citations never count.
 * Pre-deal market-cap and funding citations (`preDealValuationSource`) are
 * not acquisition corroboration. Same-issuer requires every named party to
 * be one side of the deal. Buyer and target filings stay party disclosures.
 */
export function assessCitationIndependence(
  runs: readonly EvidenceRun[],
  parties: CitationParties = {},
): CitationIndependence {
  const qualifying = runs.filter((run) =>
    !isResearchHeuristicCitation(run.citation)
  );
  const origins = qualifying.map((run) =>
    citationOrigin(run.citation, parties)
  );
  const hasPrimary = qualifying.some((run) => run.tier === "primary");
  const hasIndependent = qualifying.some((run, index) =>
    (run.tier === "secondary" || run.tier === "tertiary") &&
    isIndependentOrigin(origins[index] ?? "unknown")
  );
  const nonIndependentCluster = origins.length >= 2 &&
    origins.every((origin) =>
      origin === "party" || origin === "wire" || origin === "filing_host"
    );
  const namedRoles = new Set<"acquirer" | "target">();
  for (const run of qualifying) {
    const role = attributedIssuerRole(run.citation, parties);
    if (role) namedRoles.add(role);
  }
  const partyCluster = hasPrimary && nonIndependentCluster && !hasIndependent;
  return {
    hasDualSource: hasPrimary && hasIndependent,
    sameIssuerDisclosures: partyCluster && namedRoles.size === 1,
    transactionPartyDisclosures: partyCluster && namedRoles.size > 1,
  };
}

/** True when `assessCitationIndependence` finds a primary and an outside author. */
export function hasPrimaryAndIndependent(
  runs: readonly EvidenceRun[],
  parties: CitationParties = {},
): boolean {
  return assessCitationIndependence(runs, parties).hasDualSource;
}

export interface LadderLink {
  readonly citation?: string;
  readonly url: string;
}

/**
 * Builds an evidence ladder from a verified deal's source string and value fields.
 * `links` attach public URLs to citation text that is already stored. They
 * add no citations, so corroboration counts stay the same.
 */
export function buildEvidenceLadder(
  deal: DealDetail,
  links: readonly LadderLink[] = [],
): EvidenceLadderResult {
  const acq = deal.acquisition;
  const linked = new Map<string, string>();
  for (const link of links) {
    if (link.citation) linked.set(citationKey(link.citation), link.url);
  }
  const ticker = deal.acquirer.ticker;
  const seen = new Set<string>();
  const runs: EvidenceRun[] = [];
  let omittedHeuristicCount = 0;

  function pushCitation(citation: string): void {
    const key = citationKey(citation);
    if (!key || seen.has(key)) return;
    seen.add(key);
    if (isResearchHeuristicCitation(citation)) {
      omittedHeuristicCount += 1;
      return;
    }
    const tier = classifyCitation(citation);
    const url = linked.get(key) ?? inferSourceUrl(citation, ticker);
    runs.push({
      tier,
      label: tierLabel(tier),
      citation,
      url,
      urlKind: url
        ? (isEdgarLocatorUrl(url) ? "edgar_locator" : "direct")
        : undefined,
    });
  }

  for (const part of splitSources(acq.source)) {
    pushCitation(part);
  }

  if (runs.length === 0) {
    runs.push({
      tier: "unknown",
      label: tierLabel("unknown"),
      citation: "No source citation on record",
    });
  }

  const primaryCount = runs.filter((r) => r.tier === "primary").length;
  const secondaryCount = runs.filter((r) => r.tier === "secondary").length;
  const independence = assessCitationIndependence(runs, {
    acquirerName: deal.acquirer.name,
    targetName: deal.target.name,
  });
  const hasDualSource = independence.hasDualSource;
  const sameIssuerDisclosures = independence.sameIssuerDisclosures;
  const transactionPartyDisclosures = independence.transactionPartyDisclosures;
  const pressOnly = !hasDualSource && primaryCount === 0 && runs.length >= 2;

  const priceDisclosed = typeof acq.dealValue === "number";
  const limitations: string[] = [];

  if (omittedHeuristicCount > 0) {
    limitations.push(
      "Research/affinity citations are labeled cited_* or affinity and do not count toward dual-source corroboration.",
    );
  }

  if (pressOnly) {
    limitations.push(
      "Citations are press/IR only — two wires of the same announcement are not dual-source. Add a primary filing.",
    );
  } else if (sameIssuerDisclosures) {
    limitations.push(
      "These citations do not establish an independent author. SEC hosting and the issuer's own publicity are the same issuer's disclosures.",
    );
  } else if (transactionPartyDisclosures) {
    limitations.push(
      "These citations are disclosures by the buyer and the target. Separate filings from the two parties are not one issuer, and they are not an independent second author.",
    );
  } else if (!hasDualSource) {
    limitations.push(
      "Single-source or weak corroboration — treat valuation and timing as directional.",
    );
  }
  if (!priceDisclosed) {
    limitations.push(
      "Deal value not disclosed in verified record; multiples and comparables exclude this transaction.",
    );
  } else if (acq.dealValueNote) {
    limitations.push(acq.dealValueNote);
  }
  if (acq.preDealValuationSource) {
    limitations.push(
      `Pre-deal valuation sourced from: ${acq.preDealValuationSource}. Pre-deal market-cap and funding citations do not corroborate the acquisition.`,
    );
  }

  return {
    runs,
    primaryCount,
    secondaryCount,
    hasDualSource,
    sameIssuerDisclosures,
    transactionPartyDisclosures,
    pressOnly,
    priceDisclosed,
    priceNote: acq.dealValueNote,
    limitations,
  };
}
