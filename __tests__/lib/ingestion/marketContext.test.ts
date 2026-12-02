import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/enrichment/market-context/route";
import {
  fetchMarketContext,
  marketContextQuery,
} from "@/lib/ingestion/marketContext";

const mockFetch = vi.fn();

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  };
}

describe("marketContextQuery", () => {
  it("accepts a company name and rejects a short or marked-up name", () => {
    expect(marketContextQuery("  Organon ")).toBe("Organon");
    expect(marketContextQuery("ab")).toBeNull();
    expect(marketContextQuery("Organon<script>")).toBeNull();
  });
});

describe("fetchMarketContext", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockImplementation((url: string) => {
      const target = new URL(String(url));
      const host = target.hostname;
      if (host === "data.cdc.gov") {
        return Promise.resolve(jsonResponse(200, [{
          facilityname: "Example Fertility",
          city: "Boston",
          locationabbr: "MA",
          question: "What percentage of transfers resulted in live births?",
          data_value: '"N/A"',
          data_value_footnote:
            "No cycles meeting this criterion were reported.",
        }]));
      }
      if (host === "openpaymentsdata.cms.gov") {
        return Promise.reject(new Error("TimeoutError"));
      }
      if (host === "data.medicaid.gov") {
        return Promise.resolve(jsonResponse(200, {
          count: 2,
          results: [{
            product_name: "NEXPLANON ",
            ndc: "78206014501",
            state: "AK",
            year: "2025",
            quarter: "4",
            number_of_prescriptions: null,
            total_amount_reimbursed: null,
            suppression_used: "true",
          }],
        }));
      }
      if (
        host === "api.fda.gov" && target.pathname === "/drug/orangebook.json"
      ) {
        return Promise.resolve(jsonResponse(404, null));
      }
      if (host === "api.fda.gov" && target.pathname === "/device/event.json") {
        return Promise.resolve(jsonResponse(200, {
          results: [{ term: "Injury", count: 3 }],
        }));
      }
      return Promise.resolve(jsonResponse(500, null));
    });
  });

  it("keeps recorded strings and leaves a failed source on its own row", async () => {
    const result = await fetchMarketContext("Organon");
    const art = result.sources.find((source) => source.id === "cdc_art");
    const payments = result.sources.find((source) =>
      source.id === "open_payments"
    );
    const medicaid = result.sources.find((source) =>
      source.id === "medicaid_sdud"
    );
    const orange = result.sources.find((source) => source.id === "orange_book");
    const events = result.sources.find((source) =>
      source.id === "device_events"
    );

    expect(art?.ok).toBe(true);
    expect(
      art?.rows[0]?.cells.find((entry) => entry.label === "Recorded value")
        ?.value,
    )
      .toBe("N/A");
    expect(
      art?.rows[0]?.cells.find((entry) => entry.label === "Footnote")?.value,
    )
      .toContain("No cycles");
    expect(payments?.ok).toBe(false);
    expect(payments?.error).toMatch(/TimeoutError/);
    expect(
      medicaid?.rows[0]?.cells.find((entry) => entry.label === "Prescriptions")
        ?.value,
    )
      .toBe("suppressed");
    expect(orange?.ok).toBe(true);
    expect(orange?.rows).toEqual([]);
    expect(
      events?.rows[0]?.cells.find((entry) => entry.label === "Reports")?.value,
    )
      .toBe("3");
    expect(result.notice).toMatch(/not verified transactions/);
  });
});

describe("market-context route", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockResolvedValue(jsonResponse(404, null));
  });

  it("rejects a name that cannot be sent upstream", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/enrichment/market-context?name=a"),
    );
    expect(response.status).toBe(400);
  });
});
