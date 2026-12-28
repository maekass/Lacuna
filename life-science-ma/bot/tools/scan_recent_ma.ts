import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";

import { scanRecentFilings } from "../lib/secScan.ts";

const CURSOR_KEY = "scan:submissionCursor";
const CANDIDATE_KEY = "candidates";
const REVIEWED_KEY = "scan:reviewed";

type CandidateRecord = {
  accession: string;
  companyName: string;
  form: string;
  filingDate: string;
  sourceUrl: string;
  reasons: string[];
  excerpt: string;
};

function reviewedAccessions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function cursorIndex(value: unknown): number {
  if (typeof value !== "object" || value === null || !("index" in value)) {
    return 0;
  }
  const index = value.index;
  return typeof index === "number" && Number.isFinite(index) ? index : 0;
}

function existingCandidates(value: unknown): Record<string, CandidateRecord> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const kept: Record<string, CandidateRecord> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "object" || entry === null) continue;
    const row = entry as Partial<CandidateRecord>;
    if (
      typeof row.accession !== "string" || typeof row.filingDate !== "string"
    ) {
      continue;
    }
    kept[key] = {
      accession: row.accession,
      companyName: typeof row.companyName === "string" ? row.companyName : "",
      form: typeof row.form === "string" ? row.form : "",
      filingDate: row.filingDate,
      sourceUrl: typeof row.sourceUrl === "string" ? row.sourceUrl : "",
      reasons: Array.isArray(row.reasons)
        ? row.reasons.filter((reason): reason is string =>
          typeof reason === "string"
        )
        : [],
      excerpt: typeof row.excerpt === "string" ? row.excerpt : "",
    };
  }
  return kept;
}

export default defineTool({
  description:
    "Search SEC EDGAR for recent women's health life-science M&A filings. Screens each filing, drops consumer health and wellness, and stores staged candidates. Does not edit the verified dataset and does not fetch non-SEC websites.",
  effect: "idempotent",
  inputSchema: z.object({
    sinceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  dryRunResult: ({ sinceDate }) => ({
    sinceDate: sinceDate ?? null,
    secStatus: "dry_run",
    staged: [],
    rejected: [],
    publicationOccurred: false,
  }),
  async execute({ sinceDate }, ctx) {
    const cursor = cursorIndex(await ctx.host.kv.get(CURSOR_KEY));
    const seen = reviewedAccessions(await ctx.host.kv.get(REVIEWED_KEY));
    const result = await scanRecentFilings({
      sinceDate,
      startCursor: cursor,
      seenAccessions: seen,
    });
    if (result.secStatus !== "ok") return result;

    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
      .slice(0, 10);
    const stored = existingCandidates(await ctx.host.kv.get(CANDIDATE_KEY));
    for (const [key, row] of Object.entries(stored)) {
      if (row.filingDate < cutoff) delete stored[key];
    }
    for (const filing of result.staged) {
      stored[filing.accession] = {
        accession: filing.accession,
        companyName: filing.companyName,
        form: filing.form,
        filingDate: filing.filingDate,
        sourceUrl: filing.sourceUrl,
        reasons: filing.reasons,
        excerpt: filing.excerpt,
      };
    }
    await ctx.host.kv.put(CANDIDATE_KEY, stored);
    await ctx.host.kv.put(CURSOR_KEY, { index: result.nextCursor });
    const reviewed = [...new Set([...result.reviewedAccessions, ...seen])]
      .slice(
        0,
        500,
      );
    await ctx.host.kv.put(REVIEWED_KEY, reviewed);
    return { ...result, storedCandidateCount: Object.keys(stored).length };
  },
});
