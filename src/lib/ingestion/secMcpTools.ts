import { z } from "zod";
import { classifyDeal } from "@/lib/ingestion/dealClassificationEngine";
import { parseItem201 } from "@/lib/ingestion/secEdgarConnector";
import {
  runSecIngest,
  type SecIngestOptions,
  type SecIngestResult,
} from "@/lib/ingestion/secIngestPipeline";

const WROTE_VERIFIED_DATASET = false as const;

const scanArgs = z.object({
  text: z.string().min(1),
  accession: z.string().min(1),
  filingUrl: z.string().min(1),
  filingDate: z.string().min(1),
  acquirerName: z.string().min(1),
  acquirerCik: z.string().min(1),
  acquirerTicker: z.string().optional(),
  formType: z.string().optional(),
  sicCode: z.string().optional(),
  sicDescription: z.string().optional(),
});

const classifyArgs = z.object({
  filingText: z.string().min(1),
  targetName: z.string().optional(),
  acquirerName: z.string().optional(),
  sicDescription: z.string().optional(),
  sicCode: z.string().optional(),
});

const syncArgs = z.object({
  dryRun: z.boolean().optional(),
  sinceDate: z.string().optional(),
  extraTickers: z.array(z.string()).optional(),
  limitPerTicker: z.number().int().positive().optional(),
  forceKeywordOnly: z.boolean().optional(),
});

export const SEC_MCP_TOOLS = [
  {
    name: "sec_scan_acquisitions",
    description:
      "Parse one 8-K Item 2.01 into an acquisition candidate. Does not write dataset.verified.json.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        accession: { type: "string" },
        filingUrl: { type: "string" },
        filingDate: { type: "string" },
        acquirerName: { type: "string" },
        acquirerCik: { type: "string" },
      },
      required: [
        "text",
        "accession",
        "filingUrl",
        "filingDate",
        "acquirerName",
        "acquirerCik",
      ],
    },
  },
  {
    name: "sec_classify_deal",
    description:
      "Classify one filing as women's-health relevant. Returns a candidate. Does not publish it.",
    inputSchema: {
      type: "object",
      properties: { filingText: { type: "string" } },
      required: ["filingText"],
    },
  },
  {
    name: "sec_sync_deals",
    description:
      "Scan SEC candidates. dryRun defaults to true. Pending-deal sync is separate from the verified dataset.",
    inputSchema: {
      type: "object",
      properties: { dryRun: { type: "boolean" } },
    },
  },
] as const;

export type SecIngestRunner = (
  options: SecIngestOptions,
) => Promise<SecIngestResult>;

export async function callSecMcpTool(
  name: string,
  args: unknown,
  runIngest: SecIngestRunner = runSecIngest,
): Promise<Record<string, unknown>> {
  if (name === "sec_scan_acquisitions") {
    const parsed = scanArgs.parse(args);
    return {
      candidate: parseItem201(parsed) ?? null,
      wroteVerifiedDataset: WROTE_VERIFIED_DATASET,
    };
  }
  if (name === "sec_classify_deal") {
    const parsed = classifyArgs.parse(args);
    return {
      candidate: classifyDeal(parsed),
      wroteVerifiedDataset: WROTE_VERIFIED_DATASET,
    };
  }
  if (name === "sec_sync_deals") {
    const parsed = syncArgs.parse(args ?? {});
    const dryRun = parsed.dryRun !== false;
    const result = await runIngest({
      dryRun,
      sinceDate: parsed.sinceDate,
      extraTickers: parsed.extraTickers,
      limitPerTicker: parsed.limitPerTicker,
      forceKeywordOnly: parsed.forceKeywordOnly ?? true,
    });
    return {
      dryRun,
      candidates: result.classified,
      sync: dryRun ? null : result.sync,
      wroteVerifiedDataset: WROTE_VERIFIED_DATASET,
    };
  }
  throw new Error(`Unknown SEC MCP tool ${name}`);
}
