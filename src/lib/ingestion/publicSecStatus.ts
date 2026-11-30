/**
 * Public wording for SEC ingest and the review queue.
 * Setup steps stay in docs and operator scripts, not in this copy.
 */

export interface PublicSecIngestInput {
  readonly lastRunAt: string | null;
  readonly status?: string | null;
  readonly datasetUpdated: string | null;
}

/** Status line when no ingest run is recorded. Does not say the feed is healthy. */
export function formatPublicSecIngestStatus(
  input: PublicSecIngestInput,
): string {
  if (input.lastRunAt) {
    const status = input.status?.trim() || "status not recorded";
    return (
      `SEC filing ingest last recorded ${status} at ${input.lastRunAt}. ` +
      "Only rows promoted into the curated file are shown as verified deals."
    );
  }
  const freshness = input.datasetUpdated
    ? `Coverage is the curated file as of ${input.datasetUpdated}.`
    : "A curated-file update date is not available, so freshness cannot be stated.";
  return (
    `SEC filing ingest is not running in this deployment. ${freshness} ` +
    "Newer filings are not added automatically."
  );
}

export const PUBLIC_QUEUE_UNAVAILABLE =
  "Review-queue counts are unavailable in this deployment. Unavailable is not the same as zero.";

export const PUBLIC_REVIEW_QUEUE_UNAVAILABLE =
  "The review queue is not available in this deployment. Curated deals are unchanged.";
