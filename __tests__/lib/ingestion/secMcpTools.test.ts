import { describe, expect, it } from "vitest";
import { callSecMcpTool } from "@/lib/ingestion/secMcpTools";
import { handleSecMcpMessage } from "../../../scripts/mcp/secServer";
import type { SecIngestResult } from "@/lib/ingestion/secIngestPipeline";

describe("SEC MCP tools", () => {
  it("returns a classification candidate and does not publish the verified dataset", async () => {
    const result = await callSecMcpTool("sec_classify_deal", {
      filingText:
        "Agreement to acquire a fertility clinic and endometriosis care company.",
      targetName: "Example Fertility",
    });
    expect(result.wroteVerifiedDataset).toBe(false);
    expect(result.candidate).toMatchObject({ womensHealthRelevant: true });
  });

  it("parses an Item 2.01 candidate without writing the dataset", async () => {
    const result = await callSecMcpTool("sec_scan_acquisitions", {
      text:
        "Item 2.01 Completion of Acquisition. The registrant acquired Maven Clinic Inc.",
      accession: "0000000000-26-000001",
      filingUrl: "https://www.sec.gov/Archives/example",
      filingDate: "2026-01-15",
      acquirerName: "Example Health",
      acquirerCik: "0000000001",
    });
    expect(result.wroteVerifiedDataset).toBe(false);
    expect(result).toHaveProperty("candidate");
  });

  it("defaults deal sync to dry run", async () => {
    let seenDryRun: boolean | undefined;
    const result = await callSecMcpTool("sec_sync_deals", {}, (options) => {
      seenDryRun = options.dryRun;
      const empty: SecIngestResult = {
        scannedTickers: 0,
        unresolvedTickers: [],
        parsedFilings: [],
        classified: [],
        sync: null,
      };
      return Promise.resolve(empty);
    });
    expect(seenDryRun).toBe(true);
    expect(result.dryRun).toBe(true);
    expect(result.wroteVerifiedDataset).toBe(false);
    expect(result.sync).toBeNull();
  });

  it("lists the three tools from the MCP initialize handshake", async () => {
    const listed = await handleSecMcpMessage({
      id: 2,
      method: "tools/list",
    });
    const tools = listed?.tools as { name: string }[];
    expect(tools.map((tool) => tool.name)).toEqual([
      "sec_scan_acquisitions",
      "sec_classify_deal",
      "sec_sync_deals",
    ]);
  });
});
