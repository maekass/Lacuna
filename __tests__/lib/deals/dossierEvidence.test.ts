import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/dataset/coverage-gaps/route";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { citationCoverage } from "@/lib/deals/citationCoverage";
import {
  CITATION_SIDECAR,
  type CitationEntry,
  dealCitations,
  fieldUrl,
} from "@/lib/deals/citationSidecar";
import { buildCoverageGapList } from "@/lib/deals/coverageGaps";
import { classifyDeal } from "@/lib/deals/dealClassification";
import { buildEvidenceLadder } from "@/lib/deals/evidenceLadder";
import {
  companyFieldCitations,
  dealFieldCitations,
  type FieldCitationRow,
} from "@/lib/deals/fieldCitations";
import { getDealById } from "@/lib/deals/getDealById";
import { getDealDetailView } from "@/lib/deals/getDealDetailView";
import {
  buildPostCloseLedger,
  POST_CLOSE_CATEGORIES,
  POST_CLOSE_EVENTS,
  postCloseLedgerForDeal,
} from "@/lib/deals/postCloseLedger";

const dataset = getStaticVerifiedDataset();
const deal = (id: string) => dataset.acquisitions.find((row) => row.id === id)!;

describe("deal classification", () => {
  it("classifies every verified deal", () => {
    for (const row of dataset.acquisitions) {
      const result = classifyDeal(row);
      expect(result.kind).not.toBe("other");
      expect(result.statusDetail.length).toBeGreaterThan(0);
    }
  });

  it("names adjacency, pending close, and asset purchases", () => {
    const result = classifyDeal(deal("deal60"));
    expect(result.scopeLabel).toBe("Adjacency");
    expect(result.statusLabel).toBe("Pending close");
    expect(result.kind).toBe("asset");
    expect(classifyDeal(deal("deal7")).kindLabel).toBe("Company acquisition");
  });

  it("does not report a close span for a terminated deal", () => {
    const view = getDealDetailView(dataset, "deal12")!;
    expect(view.classification.status).toBe("terminated");
    expect(view.closeDays).toBeNull();
    expect(view.briefMarkdown).not.toMatch(/^Closed:/m);
  });
});

describe("citation sidecar", () => {
  it("references only stored rows and stored citation text", () => {
    for (const [id, entry] of Object.entries(CITATION_SIDECAR.deals)) {
      const parts = deal(id).source.split(/[;|]/).map((part) => part.trim());
      for (const source of entry.sources) {
        if (source.citation) expect(parts).toContain(source.citation);
      }
    }
    const companies = new Map(dataset.companies.map((row) => [row.id, row]));
    for (const [id, entry] of Object.entries(CITATION_SIDECAR.companies)) {
      const company = companies.get(id);
      expect(company).toBeDefined();
      for (const source of entry.sources) {
        if (source.citation) {
          expect(company!.sources).toContain(source.citation);
        }
      }
    }
  });

  it("records field URLs and conflicts only for current values", () => {
    expect(CITATION_SIDECAR.datasetVersion).toBe(
      dataset.provenance.datasetVersion,
    );
    const stale: string[] = [];
    const check = (
      id: string,
      entry: CitationEntry | undefined,
      rows: readonly FieldCitationRow[],
    ) => {
      const byField = new Map(rows.map((row) => [row.field, row]));
      for (const field of Object.keys(entry?.fields ?? {})) {
        if (!byField.get(field)?.link) stale.push(`${id}:${field}`);
      }
      for (const { field } of entry?.discrepancies ?? []) {
        if (!byField.get(field)?.discrepancy) stale.push(`${id}:${field}`);
      }
    };
    for (const row of dataset.acquisitions) {
      check(row.id, CITATION_SIDECAR.deals[row.id], dealFieldCitations(row));
    }
    for (const row of dataset.companies) {
      check(
        row.id,
        CITATION_SIDECAR.companies[row.id],
        companyFieldCitations(row),
      );
    }
    expect(stale).toEqual([]);
  });

  it("links every deal and company except the unresolved rows", () => {
    const coverage = citationCoverage(dataset);
    expect(coverage.deals - coverage.linkedDeals).toBe(
      coverage.unresolvedDeals.length,
    );
    for (const id of coverage.unlinkedCompanies) {
      expect(CITATION_SIDECAR.companies[id]?.unresolved).toBeDefined();
    }
  });

  it("drops a field URL when the stored value changes", () => {
    const entry = dealCitations("deal45");
    expect(fieldUrl(entry, "dealValue", 85)).toMatch(/^https:\/\//);
    expect(fieldUrl(entry, "dealValue", 86)).toBeUndefined();
  });

  it("adds URLs to the evidence ladder without adding citations", () => {
    const detail = getDealById(dataset, "deal29")!;
    const before = buildEvidenceLadder(detail);
    const after = getDealDetailView(dataset, "deal29")!.ladder;
    expect(after.runs).toHaveLength(before.runs.length);
    const added = dealCitations("deal29").sources.filter((row) => row.citation);
    expect(added.length).toBeGreaterThan(0);
    for (const source of added) {
      expect(after.runs.map((run) => run.url)).toContain(source.url);
    }
    expect(after.hasDualSource).toBe(before.hasDualSource);
  });

  it("marks unresolved deals and never attaches a deal URL to them", () => {
    const ledger = getDealDetailView(dataset, "deal5")!.fieldCitations;
    expect(ledger.dealUnresolved).toBeDefined();
    expect(ledger.dealLinks).toEqual([]);
  });
});

describe("post-close ledger", () => {
  it("lists the four categories and excludes open deals", () => {
    expect(
      postCloseLedgerForDeal(deal("deal29"))!.sections.map((row) =>
        row.category
      ),
    ).toEqual([...POST_CLOSE_CATEGORIES]);
    expect(postCloseLedgerForDeal(deal("deal63"))).toBeNull();
    expect(postCloseLedgerForDeal(deal("deal5"))).toBeNull();
  });

  it("stores every event on a closed deal after its close", () => {
    for (const event of POST_CLOSE_EVENTS) {
      const row = deal(event.dealId);
      expect(classifyDeal(row).status).toBe("completed");
      expect(event.date >= row.closedDate!).toBe(true);
    }
    expect(buildPostCloseLedger(dataset).rows.length).toBeGreaterThan(0);
  });
});

describe("coverage gaps", () => {
  it("compares against the three cited frames", () => {
    const list = buildCoverageGapList(dataset.acquisitions, "2026-12-28");
    expect(list.frames.map((frame) => frame.id)).toEqual([
      "wow",
      "aoa",
      "pitchbook",
    ]);
    expect(list.frames[0]!.lacunaCount).toBe(9);
    expect(list.promotion).toBe("human_review_only");
  });

  it("drops a candidate once it is in the dataset", () => {
    const list = buildCoverageGapList([
      ...dataset.acquisitions,
      { id: "deal999", targetName: "iCAD", announcedDate: "2025-04-15" },
    ], "2026-12-28");
    expect(list.candidates.map((row) => row.target)).not.toContain("iCAD");
  });

  it("serves the list over GET", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.cadence).toBe("daily");
    expect(body.candidates.length).toBeGreaterThan(0);
  });
});
