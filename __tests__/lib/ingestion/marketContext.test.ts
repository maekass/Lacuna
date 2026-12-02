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
        return Promise.resolve(jsonResponse(200, [
          {
            facilityname: "Example Fertility",
            city: "Boston",
            locationabbr: "MA",
            type: "Patient's own eggs",
            topic: "Success Rates",
            filter: "Diminished ovarian reserve",
            breakout_category: "Egg/embryo type",
            breakout: "Fresh Embryos Fresh Eggs",
            question: "What percentage of transfers resulted in live births?",
            data_value: "5/13",
            data_value_footnote: "",
          },
          {
            facilityname: "Example Fertility",
            city: "Boston",
            locationabbr: "MA",
            type: "Patient's own eggs",
            topic: "Success Rates",
            filter: "Tubal factor",
            breakout_category: "Egg/embryo type",
            breakout: "Frozen Embryos",
            question: "What percentage of transfers resulted in live births?",
            data_value: '"N/A"',
            data_value_footnote:
              "No cycles meeting this criterion were reported.",
          },
        ]));
      }
      if (host === "openpaymentsdata.cms.gov") {
        return Promise.reject(new Error("TimeoutError"));
      }
      if (host === "data.medicaid.gov") {
        return Promise.resolve(jsonResponse(200, {
          count: 2,
          results: [
            {
              utilization_type: "MCOU",
              product_name: "NEXPLANON ",
              ndc: "78206014501",
              state: "AK",
              year: "2025",
              quarter: "4",
              number_of_prescriptions: null,
              total_amount_reimbursed: null,
              suppression_used: "true",
            },
            {
              utilization_type: "FFSU",
              product_name: "NEXPLANON ",
              ndc: "78206014501",
              state: "AK",
              year: "2025",
              quarter: "4",
              number_of_prescriptions: "68",
              total_amount_reimbursed: "90839.76",
              suppression_used: "false",
            },
          ],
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
      art?.rows.map((item) =>
        item.cells.find((entry) => entry.label === "Patient group")?.value
      ),
    ).toEqual(["Diminished ovarian reserve", "Tubal factor"]);
    expect(
      art?.rows.map((item) =>
        item.cells.find((entry) => entry.label === "Breakout value")?.value
      ),
    ).toEqual(["Fresh Embryos Fresh Eggs", "Frozen Embryos"]);
    expect(
      art?.rows[1]?.cells.find((entry) => entry.label === "Recorded value")
        ?.value,
    )
      .toBe("N/A");
    expect(payments?.ok).toBe(false);
    expect(payments?.error).toMatch(/TimeoutError/);
    expect(payments?.lookupUrl).toBe(
      "https://openpaymentsdata.cms.gov/dataset/e6b17c6a-2534-4207-a4a1-6746a14911ff",
    );
    expect(
      medicaid?.rows.map((item) =>
        item.cells.find((entry) => entry.label === "Payment system")?.value
      ),
    ).toEqual(["Managed care (MCOU)", "Fee-for-service (FFSU)"]);
    expect(
      medicaid?.rows[0]?.cells.find((entry) => entry.label === "Prescriptions")
        ?.value,
    )
      .toBe("suppressed");
    expect(
      medicaid?.rows[1]?.cells.find((entry) => entry.label === "Prescriptions")
        ?.value,
    )
      .toBe("68");
    expect(orange?.ok).toBe(true);
    expect(orange?.rows).toEqual([]);
    expect(
      events?.rows[0]?.cells.find((entry) => entry.label === "Reports")?.value,
    )
      .toBe("3");
    expect(result.notice).toMatch(/not verified transactions/);
  });

  it("keeps each Orange Book product number with its own dates", async () => {
    mockFetch.mockImplementation((url: string) => {
      const target = new URL(String(url));
      if (
        target.hostname === "api.fda.gov" &&
        target.pathname === "/drug/orangebook.json"
      ) {
        return Promise.resolve(jsonResponse(200, {
          results: [
            {
              product_number: "004",
              patents: [{ expiration_date: "20300101" }],
              exclusivity: [],
              products: [{
                brand_name: "OZEMPIC",
                application_full_name: "NOVO NORDISK INC",
                application_number: "213051",
                marketing_status: "HUMAN PRESCRIPTION DRUG",
                active_ingredients: [{
                  name: "SEMAGLUTIDE",
                  strength: "0.25MG/0.5ML",
                }],
              }],
            },
            {
              product_number: "006",
              patents: [{ expiration_date: "20351231" }],
              exclusivity: [],
              products: [{
                brand_name: "OZEMPIC",
                application_full_name: "NOVO NORDISK INC",
                application_number: "213051",
                marketing_status: "HUMAN PRESCRIPTION DRUG",
                active_ingredients: [{ name: "SEMAGLUTIDE", strength: "2MG" }],
              }],
            },
          ],
        }));
      }
      return Promise.resolve(jsonResponse(404, null));
    });

    const orange = (await fetchMarketContext("Ozempic")).sources.find(
      (source) => source.id === "orange_book",
    );
    expect(
      orange?.rows.map((item) =>
        item.cells.find((entry) => entry.label === "Product number")?.value
      ),
    ).toEqual(["004", "006"]);
    expect(
      orange?.rows.map((item) =>
        item.cells.find((entry) => entry.label === "Strength")?.value
      ),
    ).toEqual(["SEMAGLUTIDE 0.25MG/0.5ML", "SEMAGLUTIDE 2MG"]);
    expect(
      orange?.rows.map((item) =>
        item.cells.find((entry) =>
          entry.label === "Patent expirations recorded"
        )?.value
      ),
    ).toEqual(["20300101", "20351231"]);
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
