import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsumerRecordToolsView } from "@/components/twenty-first/ConsumerRecordTools";
import DealRecordTools from "@/components/twenty-first/DealRecordTools";
import { DealsRecordToolsView } from "@/components/twenty-first/DealsRecordTools";
import { HubRecordToolsView } from "@/components/twenty-first/HubRecordToolsView";
import { IntelligenceRecordToolsView } from "@/components/twenty-first/IntelligenceRecordTools";
import { MethodsRecordToolsView } from "@/components/twenty-first/MethodsRecordTools";
import MissingRecordTools from "@/components/twenty-first/MissingRecordTools";
import { PayerRecordToolsView } from "@/components/twenty-first/PayerRecordTools";
import { TWENTY_FIRST } from "@/components/twenty-first/registry";
import { ResearchRecordToolsView } from "@/components/twenty-first/ResearchRecordTools";
import StagingRecordTools from "@/components/twenty-first/StagingRecordTools";
import { dealSuggestions } from "@/lib/ui/dealSearch";
import {
  buildTwentyFirstFacts,
  type TwentyFirstFacts,
} from "@/lib/ui/twentyFirstFacts";

function fixtureFacts(): TwentyFirstFacts {
  return buildTwentyFirstFacts({
    populationLabel: "Medicine & biotech",
    companies: [
      { id: "c1", name: "Alpha", sector: "Diagnostics", hq: "Boston" },
      { id: "c2", name: "Beta", sector: "Fertility", hq: "Austin" },
    ],
    acquirers: [
      { id: "a1", name: "North" },
      { id: "a2", name: "South" },
    ],
    acquisitions: [
      {
        id: "deal-a",
        targetId: "c1",
        targetName: "Alpha",
        acquirerId: "a1",
        acquirerName: "North",
        announcedDate: "2020-01-15",
        closedDate: "2020-06-01",
        dealValue: 100,
        dealType: "Acquisition",
      },
      {
        id: "deal-b",
        targetId: "c2",
        targetName: "Beta",
        acquirerId: "a2",
        acquirerName: "South",
        announcedDate: "2021-03-02",
        dealType: "Acquisition",
      },
    ],
    provenance: {
      lastUpdated: "2026-10-19",
      datasetVersion: "v11",
      datasetHash: "abc123",
      purpose: "Curated public acquisitions.",
      disclaimer: "Descriptive research, not a forecast.",
      notes: ["Counts are the verified file."],
      sources: ["SEC filings"],
    },
  });
}

function idsIn(html: string): string[] {
  return [...html.matchAll(/data-tf="([^"]+)"/g)].map((match) => match[1]);
}

describe("twenty-first record tools", () => {
  it("registers 100 distinct patterns and renders each one", () => {
    const facts = fixtureFacts();
    const html = [
      renderToStaticMarkup(<HubRecordToolsView facts={facts} />),
      renderToStaticMarkup(<DealsRecordToolsView facts={facts} />),
      renderToStaticMarkup(
        <DealRecordTools
          slice={{
            targetName: "Alpha",
            acquirerName: "North",
            sector: "Diagnostics",
            dealType: "Acquisition",
            announcedLabel: "Jan 15, 2020",
            closedLabel: "Jun 1, 2020",
            source: "https://www.sec.gov/example",
            amountLabel: "Disclosed consideration",
            valueText: "$100M",
            valueNote: null,
            comparableCount: 1,
            acquirerDealCount: 0,
            datasetUpdated: "2026-10-19",
            otherDeals: [],
          }}
        />,
      ),
      renderToStaticMarkup(<IntelligenceRecordToolsView facts={facts} />),
      renderToStaticMarkup(<MethodsRecordToolsView facts={facts} />),
      renderToStaticMarkup(<ResearchRecordToolsView facts={facts} />),
      renderToStaticMarkup(<ConsumerRecordToolsView facts={facts} />),
      renderToStaticMarkup(<PayerRecordToolsView facts={facts} />),
      renderToStaticMarkup(<StagingRecordTools />),
      renderToStaticMarkup(<MissingRecordTools />),
    ].join("\n");

    const rendered = idsIn(html);
    const expected = TWENTY_FIRST.map((row) => row.id);
    expect(new Set(expected).size).toBe(100);
    expect(rendered.sort()).toEqual([...expected].sort());
    expect(html).not.toContain("$34.1K");
    expect(html).not.toContain("500.1K");
    expect(html).not.toContain("Monthly recurring revenue");
    expect(html).toContain("Medicine &amp; biotech");
    expect(html).toContain("2");
  });

  it("leaves the numeric-amount share uncomputed when there are no deals", () => {
    const facts = buildTwentyFirstFacts({
      populationLabel: "Empty",
      companies: [],
      acquirers: [],
      acquisitions: [],
      provenance: {
        lastUpdated: "2026-10-19",
        purpose: "Empty workspace.",
        disclaimer: "No forecast.",
        notes: [],
        sources: [],
      },
    });
    expect(facts.numericAmountRate).toBeNull();
    expect(facts.numericAmountRateLabel).toBe("Not computed");
    expect(facts.acquirerFileCount).toBe(0);
  });

  it("counts alias spellings as one acquirer", () => {
    const facts = buildTwentyFirstFacts({
      populationLabel: "Medicine & biotech",
      companies: [],
      acquirers: [{ id: "a1", name: "CooperSurgical (CooperCompanies)" }],
      acquisitions: [
        {
          id: "deal-a",
          targetId: "c1",
          targetName: "Alpha",
          acquirerId: "a1",
          acquirerName: "CooperSurgical",
          announcedDate: "2020-01-15",
          dealType: "Acquisition",
        },
        {
          id: "deal-b",
          targetId: "c2",
          targetName: "Beta",
          acquirerId: "a1",
          acquirerName: "CooperSurgical (CooperCompanies)",
          announcedDate: "2021-03-02",
          dealType: "Acquisition",
        },
      ],
      provenance: {
        lastUpdated: "2026-10-19",
        purpose: "Curated public acquisitions.",
        disclaimer: "Descriptive research, not a forecast.",
        notes: [],
        sources: [],
      },
    });
    expect(facts.acquirerRows).toEqual([{
      key: "a1",
      label: "CooperSurgical (CooperCompanies)",
      count: 2,
    }]);
    expect(facts.deals.every((deal) => deal.acquirerId === "a1")).toBe(true);
  });

  it("suggests names only from the active search field", () => {
    const facts = fixtureFacts();
    expect(dealSuggestions(facts.deals, "nor", "target", "all", "all")).toEqual(
      [],
    );
    expect(dealSuggestions(facts.deals, "nor", "acquirer", "all", "all"))
      .toEqual(["North"]);
  });

  it("shows a consideration note and links a citation URL", () => {
    const html = renderToStaticMarkup(
      <DealRecordTools
        slice={{
          targetName: "Alydia Health",
          acquirerName: "Organon",
          sector: "Maternal Health",
          dealType: "Acquisition",
          announcedLabel: "Mar 1, 2021",
          closedLabel: null,
          source: "8-K https://www.sec.gov/Archives/example.htm",
          amountLabel: "Disclosed consideration",
          valueText: "$240M",
          valueNote: "Up to $240M, including $25M contingent.",
          comparableCount: 0,
          acquirerDealCount: 0,
          datasetUpdated: "2026-10-19",
          otherDeals: [],
        }}
      />,
    );
    expect(html).toContain("Up to $240M, including $25M contingent.");
    expect(html).toContain('href="https://www.sec.gov/Archives/example.htm"');
  });
});
