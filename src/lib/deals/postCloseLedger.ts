import { z } from "zod";
import rawLedger from "@/data/postCloseLedger.json";
import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import { dealCitations, fieldDiscrepancy, fieldUrl } from "./citationSidecar";
import { classifyDeal } from "./dealClassification";
import type { VerifiedAcquisition } from "./dealTypes";
import { sourceHost } from "./fieldCitations";
import { formatDealDate } from "./formatDealDate";

export const POST_CLOSE_CATEGORIES = [
  "close",
  "integration",
  "product_continuity",
  "later_financing",
] as const;
export type PostCloseCategory = (typeof POST_CLOSE_CATEGORIES)[number];

export const POST_CLOSE_LABELS: Readonly<Record<PostCloseCategory, string>> = {
  close: "Close",
  integration: "Integration",
  product_continuity: "Product continuity",
  later_financing: "Later financing",
};

const eventSchema = z.object({
  dealId: z.string().min(1),
  category: z.enum(["integration", "product_continuity", "later_financing"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  event: z.string().min(1),
  sourceTitle: z.string().min(1),
  url: z.url().refine((value) => value.startsWith("https://")),
});

const ledger = z.object({
  schemaVersion: z.literal(1),
  recordedOn: z.string(),
  events: z.array(eventSchema),
}).parse(rawLedger);

/** Curated post-close events. Each one needs a public https source. */
export const POST_CLOSE_EVENTS: readonly z.infer<typeof eventSchema>[] =
  ledger.events;

export interface PostCloseEntry {
  readonly date: string;
  readonly dateLabel: string;
  readonly event: string;
  readonly sourceTitle: string;
  readonly url?: string;
}

export interface PostCloseSection {
  readonly category: PostCloseCategory;
  readonly label: string;
  readonly entries: readonly PostCloseEntry[];
}

export interface PostCloseLedgerRow {
  readonly dealId: string;
  readonly title: string;
  readonly sections: readonly PostCloseSection[];
}

function entry(
  date: string,
  event: string,
  sourceTitle: string,
  url: string | undefined,
): PostCloseEntry {
  return {
    date,
    dateLabel: formatDealDate(date),
    event,
    sourceTitle,
    ...(url ? { url } : {}),
  };
}

function closeEntry(
  acq: VerifiedAcquisition,
  statusSource: string,
  statusAsOf: string,
): PostCloseEntry {
  const citations = dealCitations(acq.id);
  if (!acq.closedDate) {
    return entry(
      statusAsOf,
      "Reported complete. No close day was published.",
      statusSource,
      undefined,
    );
  }
  const url = fieldUrl(citations, "closedDate", acq.closedDate);
  const differs = fieldDiscrepancy(citations, "closedDate", acq.closedDate);
  if (differs) {
    return entry(
      acq.closedDate,
      `Close date as recorded. ${differs.note}`,
      sourceHost(differs.url),
      differs.url,
    );
  }
  return entry(
    acq.closedDate,
    url ? "Transaction closed." : "Close date as recorded in the curated file.",
    url ? sourceHost(url) : statusSource,
    url,
  );
}

/**
 * Sourced post-close ledger for one deal. Null unless the deal has closed
 * and its transaction source is not unresolved.
 */
export function postCloseLedgerForDeal(
  acq: VerifiedAcquisition,
): PostCloseLedgerRow | null {
  if (dealCitations(acq.id).unresolved) return null;
  const classification = classifyDeal(acq);
  if (classification.status !== "completed") return null;
  const { statusAsOf, statusSource } = classification.statusTransition;
  const close = closeEntry(acq, statusSource, statusAsOf);
  const events = POST_CLOSE_EVENTS
    .filter((row) => row.dealId === acq.id && row.date >= close.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    dealId: acq.id,
    title: `${acq.acquirerName} / ${acq.targetName}`,
    sections: POST_CLOSE_CATEGORIES.map((category) => ({
      category,
      label: POST_CLOSE_LABELS[category],
      entries: category === "close"
        ? [close]
        : events.filter((row) => row.category === category).map((row) =>
          entry(row.date, row.event, row.sourceTitle, row.url)
        ),
    })),
  };
}

export interface PostCloseLedgerView {
  readonly rows: readonly PostCloseLedgerRow[];
  readonly summary: string;
}

/**
 * Closed deals that have at least one sourced event after close, newest
 * event first. Other closed deals are counted in the summary.
 */
export function buildPostCloseLedger(
  dataset: Pick<VerifiedDataset, "acquisitions">,
): PostCloseLedgerView {
  const closed = dataset.acquisitions.flatMap((acq) =>
    postCloseLedgerForDeal(acq) ?? []
  );
  const latest = (row: PostCloseLedgerRow) =>
    row.sections.slice(1).flatMap((section) => section.entries)
      .reduce((max, item) => (item.date > max ? item.date : max), "");
  const rows = closed.filter((row) => latest(row) > "")
    .sort((a, b) => latest(b).localeCompare(latest(a)));
  return {
    rows,
    summary:
      `${rows.length} of ${closed.length} closed deals have a sourced event after close. The rest show only their close on each dossier. Recorded through ${
        formatDealDate(ledger.recordedOn)
      }.`,
  };
}
