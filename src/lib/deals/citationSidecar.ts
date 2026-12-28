import { z } from "zod";
import rawSidecar from "@/data/citations.sidecar.json";

const httpsUrl = z.url().refine((value) => value.startsWith("https://"), {
  message: "Citation URLs must use https",
});
const fieldValue = z.union([z.string(), z.number()]);

const sourceSchema = z.object({
  title: z.string().min(1),
  url: httpsUrl,
  kind: z.enum(["document", "website", "portfolio"]),
  /** Exact citation text already stored on the verified row. */
  citation: z.string().min(1).optional(),
});

const unresolvedSchema = z.object({
  note: z.string().min(1),
  relatedTitle: z.string().min(1).optional(),
  relatedUrl: httpsUrl.optional(),
});

const discrepancySchema = z.object({
  field: z.string().min(1),
  value: fieldValue,
  note: z.string().min(1),
  url: httpsUrl,
});

const entrySchema = z.object({
  sources: z.array(sourceSchema).default([]),
  fields: z.record(z.string(), z.object({ value: fieldValue, url: httpsUrl }))
    .default({}),
  discrepancies: z.array(discrepancySchema).default([]),
  unresolved: unresolvedSchema.optional(),
});

const sidecarSchema = z.object({
  schemaVersion: z.literal(1),
  datasetVersion: z.string().min(1),
  checkedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string(),
  deals: z.record(z.string(), entrySchema),
  companies: z.record(z.string(), entrySchema),
});

export type CitationSource = z.infer<typeof sourceSchema>;
export type UnresolvedCitation = z.infer<typeof unresolvedSchema>;
export type FieldDiscrepancy = z.infer<typeof discrepancySchema>;
export type CitationEntry = z.infer<typeof entrySchema>;

/** Field-level and row-level public URLs kept beside the verified dataset. */
export const CITATION_SIDECAR = sidecarSchema.parse(rawSidecar);

const EMPTY: CitationEntry = { sources: [], fields: {}, discrepancies: [] };

/** Sidecar citations for a deal. Unknown ids return an empty entry. */
export function dealCitations(dealId: string): CitationEntry {
  return CITATION_SIDECAR.deals[dealId] ?? EMPTY;
}

/** Sidecar citations for a company. Unknown ids return an empty entry. */
export function companyCitations(companyId: string): CitationEntry {
  return CITATION_SIDECAR.companies[companyId] ?? EMPTY;
}

/**
 * URL recorded for one field. Returns undefined when the live value no
 * longer matches the value that was checked, so a stale link is never shown.
 */
export function fieldUrl(
  entry: CitationEntry,
  field: string,
  value: string | number | undefined,
): string | undefined {
  const recorded = entry.fields[field];
  if (!recorded || value === undefined) return undefined;
  return recorded.value === value ? recorded.url : undefined;
}

/** Discrepancy for one field, dropped when the stored value has changed. */
export function fieldDiscrepancy(
  entry: CitationEntry,
  field: string,
  value: string | number | undefined,
): FieldDiscrepancy | undefined {
  return entry.discrepancies.find((row) =>
    row.field === field && row.value === value
  );
}

/** Parties key used by the sidecar's `parties` field. */
export function partiesValue(
  deal: { readonly acquirerName: string; readonly targetName: string },
): string {
  return `${deal.acquirerName} / ${deal.targetName}`;
}
