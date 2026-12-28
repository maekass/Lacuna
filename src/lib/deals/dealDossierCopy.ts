import type { DealStatus } from "@/lib/data/lacunaDataset/types";
import type { DealDetail } from "./dealTypes";

/**
 * Notes that keep a stored number from being read as official disclosure.
 * A number without one of these phrases is the catalog's disclosed consideration.
 * The formatted amount and its basis suffix stay elsewhere.
 */
const NOT_A_DISCLOSED_TOTAL =
  /not officially disclosed|not publicly disclosed|not fully disclosed|terms not disclosed|value not disclosed|\bestimated\b/i;

/**
 * Document title for one verified transaction, without the Lacuna suffix.
 * The root title template appends " | Lacuna" on the dossier page.
 */
export function transactionDocumentTitle(
  targetName: string,
  acquirerName: string,
  dealType: string,
): string {
  const target = targetName.trim();
  const acquirer = acquirerName.trim();
  const type = dealType.trim();
  switch (type) {
    case "Acquisition":
      return `${target} Acquisition by ${acquirer}`;
    case "Asset Acquisition":
      return `${target} Asset Acquisition by ${acquirer}`;
    case "License/Asset Acquisition":
      return `${target} License and Asset Acquisition by ${acquirer}`;
    case "Strategic Investment":
      return `${acquirer} Strategic Investment in ${target}`;
    default:
      return `${target} ${type} by ${acquirer}`;
  }
}

/** Document title for one verified dossier, without the Lacuna suffix. */
export function dealDocumentTitle(deal: DealDetail): string {
  const acq = deal.acquisition;
  return transactionDocumentTitle(
    acq.targetName,
    acq.acquirerName,
    acq.dealType,
  );
}

/**
 * Search title topic for one verified dossier, without the Lacuna suffix.
 * Company acquisitions use the recorded parties. Other recorded types, and
 * rows missing a party name, keep the existing document title so the
 * snippet does not recast a strategic investment or asset deal as a takeover.
 * Names are not shortened.
 */
export function dealMetadataTitle(deal: DealDetail): string {
  const acquirer = deal.acquisition.acquirerName.trim();
  const target = deal.acquisition.targetName.trim();
  const dealType = deal.acquisition.dealType.trim();
  if (
    acquirer.length === 0 || target.length === 0 || dealType !== "Acquisition"
  ) {
    return dealDocumentTitle(deal);
  }
  return `${acquirer} Acquires ${target}: Deal Analysis`;
}

/**
 * Whether the stored number is the record's disclosed consideration.
 * A missing number is not disclosed. A note that calls the figure an estimate
 * or not disclosed wins over the presence of the number.
 */
export function recordedConsiderationIsDisclosed(
  dealValue: number | undefined,
  dealValueNote: string | undefined,
): boolean {
  if (typeof dealValue !== "number") return false;
  const note = dealValueNote?.trim() ?? "";
  if (note.length === 0) return true;
  return !NOT_A_DISCLOSED_TOTAL.test(note);
}

/** Sheet label for a stored amount. Does not format the number. */
export function considerationLabel(
  dealValue: number | undefined,
  dealValueNote: string | undefined,
): string {
  return recordedConsiderationIsDisclosed(dealValue, dealValueNote)
    ? "Disclosed consideration"
    : "Recorded amount";
}

/** Empty state for a deal with no recorded price. Never filled by a multiple. */
export const INSUFFICIENT_DISCLOSED_DATA = "Insufficient disclosed data";

/**
 * Visible caption for the consideration block.
 * A missing number stays "Insufficient disclosed data". The value note is shown separately.
 */
export function considerationCaption(
  hasNumericAmount: boolean,
  dealValueNote: string | undefined,
): string {
  if (!hasNumericAmount) return INSUFFICIENT_DISCLOSED_DATA;
  return recordedConsiderationIsDisclosed(0, dealValueNote)
    ? "Disclosed consideration"
    : "Recorded amount";
}

/**
 * Visible text when the row has no numeric amount.
 * The value note is the record. Absence is not rewritten as "Undisclosed".
 */
export function missingConsiderationText(
  dealValueNote: string | undefined,
): string {
  const note = dealValueNote?.trim();
  if (note) return note;
  return `${INSUFFICIENT_DISCLOSED_DATA}.`;
}

/** Announcement, and the close date only when the row has one. */
export function dealStatusSentence(
  announcedLabel: string,
  closedLabel: string | null,
  status?: DealStatus,
): string {
  if (status === "terminated" || status === "abandoned") {
    return `Announced ${announcedLabel}. ${
      status === "terminated" ? "Terminated" : "Abandoned"
    }.`;
  }
  if (status === "pending_regulatory") {
    return `Announced ${announcedLabel}. Close is pending.`;
  }
  if (closedLabel) {
    return `Announced ${announcedLabel}. Closed ${closedLabel}.`;
  }
  return `Announced ${announcedLabel}. Close date is not recorded.`;
}
