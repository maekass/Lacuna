import type { DealDetail } from "./dealTypes";
import type { DealPremiumAdmission } from "./premiumAdmission";

export interface DealReadingGuide {
  readonly evidence: readonly string[];
  readonly interpretation: readonly string[];
  readonly unknowns: readonly string[];
  readonly diligence: readonly string[];
}

/**
 * Separate what the deal row cites from curated interpretation and from gaps.
 * Linked trials are not treated as a cause of the transaction.
 * A stored number is a recorded amount. The value note says whether it was
 * officially disclosed.
 */
export function buildDealReadingGuide(
  deal: DealDetail,
  regulatoryCitationCount: number,
  premium?: DealPremiumAdmission,
): DealReadingGuide {
  const acq = deal.acquisition;
  const evidence: string[] = [
    `${acq.acquirerName} and ${acq.targetName} are the parties on this row.`,
    `Announcement date ${acq.announcedDate} is recorded on the deal.`,
  ];
  if (acq.closedDate) {
    evidence.push(`Close date ${acq.closedDate} is recorded on the deal.`);
  }
  if (typeof acq.dealValue === "number") {
    const note = acq.dealValueNote?.trim();
    evidence.push(
      note
        ? `A recorded amount of ${acq.dealValue} million is on the row. Note: ${note}`
        : `A recorded amount of ${acq.dealValue} million is on the row. The row does not say what that amount includes.`,
    );
  }
  evidence.push(
    "Source citations are listed below. A link supports the wording of that citation, not every sentence on this page.",
  );

  const interpretation = [
    acq.strategicRationale.trim().length > 0
      ? "“Why this buyer” is curated interpretation stored on the row. It is not labeled as a quotation from a filing."
      : "No strategic rationale is stored on this row.",
    `${deal.target.sector} is the catalog sector for the target. Sector labels are classifications, not measurements.`,
  ];

  const unknowns: string[] = [];
  if (!acq.closedDate) {
    unknowns.push("Close date is not in the record.");
  }
  if (acq.dealValue === undefined) {
    unknowns.push(
      "No numeric consideration is on the row. Absence is not a recorded value of zero.",
    );
  } else if (acq.dealValue === 0) {
    unknowns.push(
      "The row records a deal value of zero. That is a recorded zero, not a missing field.",
    );
  }
  if (acq.earnoutComponent?.trim()) {
    unknowns.push(
      `Contingent consideration is noted separately (${acq.earnoutComponent.trim()}). It is not added into the headline amount unless the value note says so.`,
    );
  } else {
    unknowns.push(
      "No separate earnout field is populated. Check the value note and the citation for milestones or other contingent consideration.",
    );
  }
  unknowns.push(
    "The deal row has no currency code. Amounts in this app are stored as millions. Confirm the currency in the citation.",
  );
  unknowns.push(
    regulatoryCitationCount > 0
      ? "A keyed registry citation is context for the target. It does not show that a trial caused the acquisition or that it validates an investment thesis."
      : "No trial or billing code is attached to this target. That gap is not evidence about the science.",
  );

  const diligence = [
    "Read the primary filing and confirm whether the figure is upfront cash, equity value, or enterprise value.",
    "Check whether contingent payments or working-capital adjustments are inside the headline number.",
    "Treat sector comparisons on other pages as descriptions of this file, not of the market.",
  ];
  if (premium && !premium.admissible && premium.detail) {
    unknowns.push(premium.detail);
    diligence.unshift(premium.nextDiligence);
  }

  return { evidence, interpretation, unknowns, diligence };
}

/** Labels that keep a deal dossier's evidence, inference, and gaps distinct. */
export interface ReadingGuideItem {
  readonly id: "evidence" | "interpretation" | "unknown";
  readonly title: string;
  readonly body: string;
}

export const DEAL_READING_GUIDE: readonly ReadingGuideItem[] = [
  {
    id: "evidence",
    title: "Evidence",
    body:
      "Parties, dates, disclosed terms, and citations are the record. Open a source before treating a figure as final.",
  },
  {
    id: "interpretation",
    title: "Interpretation",
    body:
      "The strategic rationale and comparable tables are curated descriptions of this sample. They are not a forecast, a causal claim, or an investment recommendation.",
  },
  {
    id: "unknown",
    title: "Unknown",
    body:
      "Missing prices, adjustments, and contingent terms stay unknown. A linked trial appears only when a reviewer keyed a public citation, and that link does not establish clinical validity or acquisition causality.",
  },
];

export const NEXT_DILIGENCE_QUESTION =
  "Which filing states the final consideration, including adjustments and any contingent terms?";
