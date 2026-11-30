/**
 * Public limitation copy for optional pipelines.
 * These strings must not name environment variables, databases, or setup steps.
 */

export const SEC_INGEST_PUBLIC_UNAVAILABLE =
  "SEC filing ingest is not connected in this deployment. Verified deals come from the curated dataset.";

export const REVIEW_QUEUE_PUBLIC_UNAVAILABLE =
  "The review queue is not available in this deployment. Those rows are not part of the verified deal count.";

export const FUNDING_QUEUE_PUBLIC_UNAVAILABLE =
  "Funding-event review is not available in this deployment. Funding rows are not verified acquisitions.";

export const QUEUE_METRICS_PUBLIC_UNAVAILABLE =
  "Review-queue counts are unavailable in this deployment and are not part of the verified deal total.";

export const GENOMICS_PUBLIC_UNAVAILABLE =
  "Variant summaries are not available on this deployment.";

export const GENOMICS_PUBLIC_DESCRIPTION =
  "Optional marker summaries, separate from verified M&A deals. This view does not certify HIPAA or GDPR compliance.";
