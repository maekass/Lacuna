import { describe, expect, it, vi } from "vitest";

import {
  isMedBiotechRelevantCompany,
  loadDataset,
  screenAnnouncement,
  stripHtml,
  verifyLifeScienceDataset,
} from "../../life-science-ma/bot/lib/lifeScience.ts";
import {
  documentUrl,
  firstFilingDocument,
  parseEfts,
  parseSubmissions,
  scanRecentFilings,
} from "../../life-science-ma/bot/lib/secScan.ts";

describe("life-science announcement screen", () => {
  it("stages a diagnostic acquisition", () => {
    const result = screenAnnouncement({
      text:
        "Hologic acquired a company developing an FDA-cleared endometriosis diagnostic.",
    });
    expect(result.decision).toBe("stage");
  });

  it("rejects an explicit consumer wellness deal", () => {
    const result = screenAnnouncement({
      text: "Ro acquired a consumer wellness period-tracking subscription app.",
    });
    expect(result.decision).toBe("reject_consumer");
    expect(result.reasons.join(" ")).toMatch(/wellness/);
  });

  it("rejects a wearable brand", () => {
    const result = screenAnnouncement({
      companyName: "Oura",
      text: "Acquired a wearable marketed for women's health.",
    });
    expect(result.decision).toBe("reject_consumer");
  });

  it("rejects a fertility clinic chain that is not a life-science asset", () => {
    const result = screenAnnouncement({
      text: "The buyer acquired a fertility clinic chain across three states.",
    });
    expect(result.decision).toBe("reject_out_of_scope");
    expect(result.reasons.join(" ")).toMatch(/fertility clinic/);
  });

  it("rejects text that is not an acquisition", () => {
    const result = screenAnnouncement({
      text: "Pfizer reported quarterly earnings for its oncology franchise.",
    });
    expect(result.decision).toBe("reject_out_of_scope");
  });

  it("keeps a negated wellness sentence when the asset is a therapeutic", () => {
    const result = screenAnnouncement({
      text:
        "This is not a wellness product. The buyer acquired an FDA-cleared endometriosis therapeutic.",
    });
    expect(result.decision).toBe("stage");
  });

  it("still rejects consumer wellness when an earlier clause says the price was not disclosed", () => {
    const result = screenAnnouncement({
      text:
        "The price was not disclosed. The buyer acquired a consumer wellness subscription app.",
    });
    expect(result.decision).toBe("reject_consumer");
  });

  it("does not treat an excluded device as the acquired asset", () => {
    const result = screenAnnouncement({
      text:
        "The buyer acquired a fertility clinic chain. The deal excludes any FDA-approved device.",
    });
    expect(result.decision).toBe("reject_out_of_scope");
  });

  it("stages an FDA-cleared at-home diagnostic", () => {
    const result = screenAnnouncement({
      text:
        "The buyer acquired an FDA-cleared at-home endometriosis diagnostic.",
    });
    expect(result.decision).toBe("stage");
  });
});

describe("filing text cleanup", () => {
  it("drops tags and leaves entities encoded", () => {
    const text = stripHtml(
      "<script>ignore this</script ><p>Item 2.01 &amp; endometriosis</p>",
    );
    expect(text).toBe("Item 2.01 &amp; endometriosis");
    expect(text.includes("<")).toBe(false);
  });
});

describe("life-science dataset verification", () => {
  it("keeps consumer wellness companies out of the medicine slice", async () => {
    const loaded = await loadDataset();
    expect(loaded.dataset).not.toBeNull();
    const wellness =
      loaded.dataset?.companies.filter((company) =>
        company.evidenceClass === "consumer_wellness"
      ) ?? [];
    expect(wellness.length).toBeGreaterThan(0);
    for (const company of wellness) {
      expect(isMedBiotechRelevantCompany(company)).toBe(false);
    }
  });

  it("reports life-science counts and does not publish", async () => {
    const report = await verifyLifeScienceDataset(
      new Date("2026-12-16T12:00:00Z"),
    );
    expect("error" in report).toBe(false);
    if ("error" in report) return;
    expect(report.lifeScienceCompanyCount).toBeGreaterThan(0);
    expect(report.lifeScienceDealCount).toBeGreaterThan(0);
    expect(report.excludedConsumerCompanyCount).toBeGreaterThan(0);
    expect(report.publicationOccurred).toBe(false);
    expect(report.applicableWebsites.length).toBeGreaterThan(0);
    expect(report.applicableWebsites.some((row) => row.host === "sec.gov"))
      .toBe(
        true,
      );
    const unfetched = report.applicableWebsites.filter((row) => !row.fetched);
    expect(unfetched.length).toBeGreaterThan(0);
    expect(
      unfetched.every((row) => row.reason.includes("no bounded connector")),
    )
      .toBe(true);
  });

  it("skips SEC when the fair-access user agent is missing", async () => {
    vi.stubEnv("SEC_EDGAR_USER_AGENT", "");
    const report = await scanRecentFilings({
      sinceDate: "2026-12-01",
      now: new Date("2026-12-16T12:00:00Z"),
    });
    expect(report.secStatus).toBe("skipped");
    expect(report.staged).toEqual([]);
    expect(report.publicationOccurred).toBe(false);
    expect(report.applicableWebsites.length).toBeGreaterThan(0);
  });
});

describe("SEC filing parsers", () => {
  it("reads an EFTS hit without keeping the raw payload", () => {
    const parsed = parseEfts(JSON.stringify({
      hits: {
        total: { value: 1 },
        hits: [{
          _source: {
            ciks: ["0001234567"],
            display_names: ["Example Therapeutics"],
            form: "8-K",
            file_date: "2026-12-15",
            adsh: "0001234567-26-000001",
          },
          _id: "0001234567-26-000001:d8k.htm",
          highlight: {
            text: ["Item 2.01 acquisition of an endometriosis therapeutic"],
          },
        }],
      },
    }));
    expect(parsed.total).toBe(1);
    expect(parsed.filings[0]?.companyName).toBe("Example Therapeutics");
    expect(parsed.filings[0]?.highlight).toMatch(/endometriosis therapeutic/);
    expect(parsed.filings[0]?.primaryDocument).toBe("d8k.htm");
  });

  it("keeps Item 2.01 filings and drops other 8-Ks", () => {
    const filings = parseSubmissions(
      JSON.stringify({
        name: "Example Therapeutics",
        cik: "1234567",
        filings: {
          recent: {
            accessionNumber: ["0001234567-26-000001", "0001234567-26-000002"],
            filingDate: ["2026-12-15", "2026-12-15"],
            form: ["8-K", "8-K"],
            items: ["2.01,9.01", "5.02"],
            primaryDocDescription: [
              "Completion of acquisition",
              "Officer change",
            ],
            primaryDocument: ["ex99.htm", "d8k.htm"],
          },
        },
      }),
      "2026-12-01",
      "Example",
    );
    expect(filings).toHaveLength(1);
    expect(filings[0]?.items).toBe("2.01,9.01");
    expect(filings[0]?.primaryDocument).toBe("ex99.htm");
  });

  it("points at the primary filing document rather than the index", () => {
    expect(documentUrl("1234567", "0001234567-26-000001", "ex99.htm")).toBe(
      "https://www.sec.gov/Archives/edgar/data/1234567/000123456726000001/ex99.htm",
    );
    const linked = firstFilingDocument(
      '<a href="/Archives/edgar/data/1234567/000123456726000001/0001234567-26-000001-index.html">index</a><a href="/Archives/edgar/data/1234567/000123456726000001/d8k.htm">8-K</a>',
    );
    expect(linked).toBe(
      "https://www.sec.gov/Archives/edgar/data/1234567/000123456726000001/d8k.htm",
    );
  });
});
