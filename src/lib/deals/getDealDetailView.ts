import { formatDealDate } from "./formatDealDate";
import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import { formatDealBrief } from "@/lib/gamma/formatDealBrief";
import type { DealEmpowermentContext } from "./empowermentContextForDeal";
import { empowermentContextForDeal } from "./empowermentContextForDeal";
import { buildEvidenceLadder } from "./evidenceLadder";
import type { EvidenceLadderResult } from "./evidenceLadder";
import { getDealById } from "./getDealById";
import { listAcquirerDeals } from "./listAcquirerDeals";
import {
  type AdjacentNonPeer,
  listComparableDealSets,
} from "./listComparableDeals";
import type { ComparableDealSummary, DealDetail } from "./dealTypes";
import { closeDurationDays } from "./dealTiming";
import {
  admitDealPremium,
  type DealPremiumAdmission,
} from "./premiumAdmission";
import {
  sourcedDistinctLastKnownValuation,
  type SourcedLastKnownValuation,
} from "./sourcedLastKnownValuation";
import {
  buildDealReadingGuide,
  type DealReadingGuide,
} from "./dealReadingGuide";
import {
  type KeyedRegulatoryCitation,
  keyedRegulatoryCitationsForTarget,
} from "./keyedRegulatoryCitations";
import { type DossierPlace, dossierPlace } from "./dossierPlace";
import { dealCitations } from "./citationSidecar";
import { classifyDeal, type DealClassification } from "./dealClassification";
import {
  buildFieldCitationLedger,
  companySourceList,
  type FieldCitationLedger,
  type SourceListItem,
} from "./fieldCitations";
import {
  postCloseLedgerForDeal,
  type PostCloseLedgerRow,
} from "./postCloseLedger";

export interface DealDetailView {
  deal: DealDetail;
  ladder: EvidenceLadderResult;
  comparables: ComparableDealSummary[];
  adjacencyNotPeers: AdjacentNonPeer[];
  acquirerDeals: ComparableDealSummary[];
  empowerment: DealEmpowermentContext;
  closeDays: number | null;
  announcedLabel: string;
  closedLabel: string | null;
  premiumMultiple: number | null;
  premiumPercent: number | null;
  /** Why a stored pair is or is not shown as a premium. */
  premiumAdmission: DealPremiumAdmission;
  /** Distinct sourced company valuation — null when it duplicates deal price. */
  targetLastKnownValuation: SourcedLastKnownValuation | null;
  /**
   * ClinicalTrials/FDA/CMS rows keyed to `targetId` with a public NCT/CPT
   * citation. Empty until curated — never a live company-name search.
   */
  regulatoryCitations: KeyedRegulatoryCitation[];
  briefMarkdown: string;
  provenanceLine: string;
  /** `provenance.lastUpdated` on the dataset this view was built from. */
  datasetUpdated: string;
  readingGuide: DealReadingGuide;
  /** Position in the workspace list. Null when the deal is in neither scope. */
  place: DossierPlace | null;
  classification: DealClassification;
  fieldCitations: FieldCitationLedger;
  companySources: readonly SourceListItem[];
  /** Null until the deal has closed. */
  postClose: PostCloseLedgerRow | null;
}

/**
 * Server-side dossier model for a verified deal page. Returns null when the
 * id is missing or target/acquirer links are broken.
 */
export function getDealDetailView(
  dataset: VerifiedDataset,
  dealId: string,
): DealDetailView | null {
  const deal = getDealById(dataset, dealId);
  if (!deal) return null;

  const { peers, adjacencyNotPeers } = listComparableDealSets(dataset, dealId);
  const shownIds = new Set([
    ...peers.map((row) => row.id),
    ...adjacencyNotPeers.map((row) => row.id),
  ]);
  const acquirerDeals = listAcquirerDeals(dataset, dealId, 5, shownIds);
  const ladder = buildEvidenceLadder(
    deal,
    dealCitations(deal.acquisition.id).sources,
  );
  const unresolved = dealCitations(deal.acquisition.id).unresolved;
  const recorded = classifyDeal(deal.acquisition);
  const classification: DealClassification = unresolved
    ? {
      ...recorded,
      statusLabel: `Recorded as ${recorded.statusLabel.toLowerCase()}`,
      statusDetail: `${recorded.statusDetail} Unconfirmed by a public source.`,
    }
    : recorded;
  const closeDays = classification.status === "completed" && !unresolved
    ? closeDurationDays(
      deal.acquisition.announcedDate,
      deal.acquisition.closedDate,
    )
    : null;
  const premium = admitDealPremium(deal.acquisition);
  const empowerment = empowermentContextForDeal(deal, dataset);
  const regulatoryCitations = keyedRegulatoryCitationsForTarget(deal.target.id);
  const targetLastKnownValuation = sourcedDistinctLastKnownValuation({
    lastKnownValuation: deal.target.lastKnownValuation,
    valuationSource: deal.target.valuationSource,
    dealValue: deal.acquisition.dealValue,
    preDealValuation: deal.acquisition.preDealValuation,
  });

  return {
    deal,
    ladder,
    comparables: peers,
    adjacencyNotPeers,
    acquirerDeals,
    empowerment,
    closeDays,
    announcedLabel: formatDealDate(deal.acquisition.announcedDate),
    closedLabel: deal.acquisition.closedDate
      ? formatDealDate(deal.acquisition.closedDate)
      : null,
    premiumMultiple: premium.multiple,
    premiumPercent: premium.percent,
    premiumAdmission: premium,
    targetLastKnownValuation,
    regulatoryCitations,
    readingGuide: buildDealReadingGuide(
      deal,
      regulatoryCitations.length,
      premium,
    ),
    briefMarkdown: formatDealBrief(deal, peers, {
      classification,
      ladder,
      adjacencyNotPeers,
      closeDays,
      premiumMultiple: premium.multiple,
      premiumWithheld: premium.detail || undefined,
      targetLastKnownValuation,
      targetSources: deal.target.sources,
      empowerment,
      disclaimer: dataset.provenance.disclaimer,
    }),
    provenanceLine: [
      `Curated verified dataset${
        dataset.provenance.datasetVersion
          ? ` ${dataset.provenance.datasetVersion}`
          : ""
      }`,
      `updated ${dataset.provenance.lastUpdated}`,
      `${ladder.runs.length} citations on this deal`,
      dataset.provenance.disclaimer,
    ].join(" · "),
    datasetUpdated: dataset.provenance.lastUpdated,
    place: dossierPlace(dataset, dealId),
    classification,
    fieldCitations: buildFieldCitationLedger(deal, dataset.acquisitions),
    companySources: companySourceList(deal.target)
      .sort((a, b) => Number(Boolean(b.url)) - Number(Boolean(a.url))),
    postClose: postCloseLedgerForDeal(deal.acquisition),
  };
}
