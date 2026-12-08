import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PRECISION_WATCHLIST } from "@/data/precisionWatchlist";
import { computeHeadlineStatsFromDataset } from "@/lib/data/computeHeadlineStats";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { dealsHrefForExactAcquirer } from "@/lib/watchlist/acquirerLink";
import { pedigreeBadge } from "@/lib/watchlist/pedigreeBadge";
import {
  watchlistNoteCountLabel,
  watchlistProvenanceLine,
} from "@/lib/watchlist/watchlistProvenance";
import {
  applyWatchlistParams,
  candidateFromSearchParams,
  citationHref,
  filtersFromSearchParams,
  filterWatchlistCandidates,
  pathwayMatchesRegulatoryFilter,
  pathWithQuery,
} from "@/lib/watchlist/watchlistQuery";
import { WATCHLIST_INDICATIONS, WATCHLIST_STAGES } from "@/types/watchlist";

const ROOT = path.resolve(__dirname, "../../..");

describe("precision watchlist isolation", () => {
  const dataset = getStaticVerifiedDataset();
  const acquirerNames = dataset.acquirers.map((row) => row.name);

  it("keeps the sourced notes out of the verified file and its census", () => {
    expect(PRECISION_WATCHLIST.map((row) => row.id)).toEqual([
      "endoguard",
      "detelladx",
      "curiva",
      "duke-lynch-endometrial",
      "femsmaht-wyss",
      "menosense-wyss",
      "wyss-pas-diagnostic",
      "homescope-mgb",
      "avant-genomics",
      "mosaic-uva",
      "calidar-duke",
      "callascope-duke",
      "stanford-biodesign-poc-biomarker",
      "iollo-stanford",
      "trudiagnostic-womens-epigenetics",
    ]);
    expect(dataset.provenance.datasetVersion).toBe("v11");
    expect(dataset.companies).toHaveLength(152);
    expect(dataset.acquirers).toHaveLength(38);
    expect(dataset.acquisitions).toHaveLength(61);
    const stats = computeHeadlineStatsFromDataset(dataset);
    expect(stats.disclosedValueBillionsLabelWh).toBe("$22.1B");
    expect(stats.verifiedDeals).toBe(61);
    expect(stats.companiesInNetwork).toBe(152);
    expect(stats.acquirerCount).toBe(38);

    const file = readFileSync(
      path.join(ROOT, "src/data/dataset.verified.json"),
      "utf8",
    );
    for (const row of PRECISION_WATCHLIST) {
      expect(file).not.toContain(row.id);
      expect(file).not.toContain(row.name);
      expect(dataset.companies.some((company) => company.id === row.id))
        .toBe(false);
    }
    const headline = readFileSync(
      path.join(ROOT, "src/lib/data/computeHeadlineStats.ts"),
      "utf8",
    );
    expect(headline).not.toMatch(/precisionWatchlist|WatchlistCandidate/);
  });

  it("stores no source URL and no backslash-dollar escape", () => {
    const source = readFileSync(
      path.join(ROOT, "src/data/precisionWatchlist.ts"),
      "utf8",
    );
    const types = readFileSync(
      path.join(ROOT, "src/types/watchlist.ts"),
      "utf8",
    );
    expect(source.includes("\\$")).toBe(false);
    expect(types.includes("\\$")).toBe(false);
    expect(source).not.toMatch(/https?:\/\//);
    for (const row of PRECISION_WATCHLIST) {
      expect(row.institutionalPedigree.sourceUrl).toBeUndefined();
      expect(citationHref(row.institutionalPedigree.sourceUrl)).toBeNull();
      expect(row.observedEvidence.length).toBeGreaterThan(0);
      expect(row.analyticalInterpretation.length).toBeGreaterThan(0);
      expect(row.explicitUncertainty.length).toBeGreaterThan(0);
    }
    expect(citationHref("https://example.edu/award")).toBe(
      "https://example.edu/award",
    );
    expect(citationHref("not a url")).toBeNull();
  });

  it("links only acquirer names that exist verbatim", () => {
    const names = new Set(acquirerNames);
    expect(names.has("Hologic")).toBe(true);
    expect(names.has("LabCorp")).toBe(true);
    for (const row of PRECISION_WATCHLIST) {
      for (const acquirer of row.acquirerOverlap.matchedV11Acquirers) {
        expect(names.has(acquirer)).toBe(true);
        expect(dealsHrefForExactAcquirer(acquirer, acquirerNames)).toBe(
          `/deals?acquirer=${
            encodeURIComponent(acquirer).replaceAll("%20", "+")
          }#verified-transactions`,
        );
      }
    }
    expect(dealsHrefForExactAcquirer("Hologic", acquirerNames)).toBe(
      "/deals?acquirer=Hologic#verified-transactions",
    );
    expect(
      PRECISION_WATCHLIST.find((row) => row.id === "duke-lynch-endometrial")
        ?.acquirerOverlap.matchedV11Acquirers,
    ).toEqual(["LabCorp"]);
    expect(
      PRECISION_WATCHLIST.find((row) => row.id === "wyss-pas-diagnostic")
        ?.acquirerOverlap.matchedV11Acquirers,
    ).toEqual(["LabCorp", "Hologic"]);
    expect(
      PRECISION_WATCHLIST.find((row) => row.id === "homescope-mgb")
        ?.acquirerOverlap.matchedV11Acquirers,
    ).toEqual(["Hologic", "LabCorp"]);
    expect(pedigreeBadge(
      PRECISION_WATCHLIST.find((row) => row.id === "mosaic-uva")!,
    )).toBe("UVA · NIH");
    expect(
      PRECISION_WATCHLIST.find((row) => row.id === "callascope-duke")
        ?.acquirerOverlap.matchedV11Acquirers,
    ).toEqual(["Hologic"]);
    expect(
      PRECISION_WATCHLIST.find((row) =>
        row.id === "trudiagnostic-womens-epigenetics"
      )
        ?.acquirerOverlap.matchedV11Acquirers,
    ).toEqual(["LabCorp"]);
    expect(PRECISION_WATCHLIST).toHaveLength(15);
    expect(dealsHrefForExactAcquirer("CooperSurgical", acquirerNames))
      .toBeNull();
    expect(dealsHrefForExactAcquirer("Organon", acquirerNames)).toContain(
      "/deals?acquirer=",
    );
    expect(pedigreeBadge(
      PRECISION_WATCHLIST.find((row) => row.id === "femsmaht-wyss")!,
    )).toBe("Wyss · Harvard");
    expect(dealsHrefForExactAcquirer("Labcorp", acquirerNames)).toBeNull();
    for (
      const plain of [
        "PinkDx",
        "Ananya Health",
        "Mercy BioAnalytics",
        "AOA Dx",
        "Mercy Bio",
      ]
    ) {
      expect(dealsHrefForExactAcquirer(plain, acquirerNames)).toBeNull();
    }
  });

  it("filters notes and drops a trailing question mark when the query is empty", () => {
    const gyn = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: "Gyn & Breast Oncology",
      stage: null,
      regulatory: null,
    });
    expect(gyn.map((row) => row.id)).toEqual([
      "endoguard",
      "detelladx",
      "curiva",
      "duke-lynch-endometrial",
      "homescope-mgb",
      "avant-genomics",
      "calidar-duke",
      "callascope-duke",
    ]);
    const endometriosis = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: "Endometriosis",
      stage: null,
      regulatory: null,
    });
    expect(endometriosis.map((row) => row.id)).toEqual(["femsmaht-wyss"]);
    const maternal = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: "Maternal & Endocrine",
      stage: null,
      regulatory: null,
    });
    expect(maternal.map((row) => row.id)).toEqual([
      "menosense-wyss",
      "wyss-pas-diagnostic",
      "stanford-biodesign-poc-biomarker",
    ]);
    const clia = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: null,
      stage: null,
      regulatory: "CLIA LDT First",
    });
    expect(clia.map((row) => row.id)).toEqual([
      "endoguard",
      "detelladx",
      "duke-lynch-endometrial",
      "femsmaht-wyss",
      "wyss-pas-diagnostic",
      "iollo-stanford",
      "trudiagnostic-womens-epigenetics",
    ]);
    const device = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: null,
      stage: null,
      regulatory: "FDA Device / Imaging",
    });
    expect(device.map((row) => row.id)).toEqual([
      "curiva",
      "menosense-wyss",
      "homescope-mgb",
      "calidar-duke",
      "callascope-duke",
      "stanford-biodesign-poc-biomarker",
    ]);
    expect(pathwayMatchesRegulatoryFilter(
      "FDA 510(k) / De Novo (Imaging / Hardware)",
      "FDA Device / Imaging",
    )).toBe(true);
    expect(pathwayMatchesRegulatoryFilter(
      "FDA PMA / De Novo (Class II/III Diagnostic)",
      "FDA Device / Imaging",
    )).toBe(true);
    expect(pathwayMatchesRegulatoryFilter(
      "RUO / Pharma Companion-Dx → FDA PMA",
      "RUO / Companion-Dx",
    )).toBe(true);
    expect(pathwayMatchesRegulatoryFilter(
      "CLIA LDT Registry → FDA PMA",
      "CLIA LDT First",
    )).toBe(true);
    const preSpinout = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: null,
      stage: "Pre-Spinout / Academic Lab",
      regulatory: null,
    });
    expect(preSpinout.map((row) => row.id)).toEqual([
      "duke-lynch-endometrial",
      "femsmaht-wyss",
      "menosense-wyss",
      "wyss-pas-diagnostic",
      "homescope-mgb",
      "mosaic-uva",
      "callascope-duke",
      "stanford-biodesign-poc-biomarker",
    ]);
    const autoimmune = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: "Autoimmune & Exposome",
      stage: null,
      regulatory: null,
    });
    expect(autoimmune.map((row) => row.id)).toEqual([
      "mosaic-uva",
      "iollo-stanford",
      "trudiagnostic-womens-epigenetics",
    ]);
    const preSeed = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: null,
      stage: "Pre-Seed / Angel-Backed",
      regulatory: null,
    });
    expect(preSeed.map((row) => row.id)).toEqual([
      "curiva",
      "calidar-duke",
      "iollo-stanford",
      "trudiagnostic-womens-epigenetics",
    ]);
    const ruo = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: null,
      stage: null,
      regulatory: "RUO / Companion-Dx",
    });
    expect(ruo.map((row) => row.id)).toEqual(["avant-genomics", "mosaic-uva"]);
    const grant = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: null,
      stage: "Incorporated · Grant-Backed ($0 VC)",
      regulatory: null,
    });
    expect(grant.map((row) => row.id)).toEqual([
      "endoguard",
      "detelladx",
      "avant-genomics",
    ]);
    const none = filterWatchlistCandidates(PRECISION_WATCHLIST, {
      indication: "Endometriosis",
      stage: "Pre-Seed / Angel-Backed",
      regulatory: null,
    });
    expect(none).toEqual([]);
    expect(
      filtersFromSearchParams(
        new URLSearchParams("indication=Endometrial+Cancer"),
      ).indication,
    ).toBeNull();
    const legacyDevice = filtersFromSearchParams(
      new URLSearchParams(
        "view=watchlist&candidate=curiva&regulatory=FDA+Device+%28POC%29",
      ),
    );
    expect(legacyDevice.regulatory).toBe("FDA Device / Imaging");
    expect(
      filterWatchlistCandidates(PRECISION_WATCHLIST, legacyDevice).map((row) =>
        row.id
      ),
    ).toEqual([
      "curiva",
      "menosense-wyss",
      "homescope-mgb",
      "calidar-duke",
      "callascope-duke",
      "stanford-biodesign-poc-biomarker",
    ]);

    const open = applyWatchlistParams(new URLSearchParams(), {
      view: "watchlist",
      candidate: "endoguard",
    });
    expect(pathWithQuery("/intelligence", open)).toBe(
      "/intelligence?view=watchlist&candidate=endoguard",
    );
    const closed = applyWatchlistParams(open, {
      candidate: null,
      panel: null,
    });
    expect(pathWithQuery("/intelligence", closed)).toBe(
      "/intelligence?view=watchlist",
    );
    expect(pathWithQuery("/intelligence", closed)).not.toMatch(/\?$/);
    const cleared = applyWatchlistParams(open, {
      view: null,
      candidate: null,
    });
    expect(cleared.toString()).toBe("");
    expect(pathWithQuery("/intelligence", cleared)).toBe("/intelligence");
    expect(pathWithQuery("/intelligence", cleared)).not.toContain("?");

    expect(
      candidateFromSearchParams(open, PRECISION_WATCHLIST)?.id,
    ).toBe("endoguard");
    const hiddenByFilter = new URLSearchParams(
      "view=watchlist&candidate=endoguard&indication=Endometriosis",
    );
    expect(
      candidateFromSearchParams(hiddenByFilter, PRECISION_WATCHLIST)?.id,
    ).toBe("endoguard");
    expect(
      candidateFromSearchParams(
        new URLSearchParams("view=watchlist&candidate=nonexistent"),
        PRECISION_WATCHLIST,
      ),
    ).toBeNull();
  });

  it("keeps the watchlist census sentence outside the verified file", () => {
    expect(watchlistProvenanceLine("v11", 61)).toBe(
      "Analytical Watchlist · Institutionally incubated & precision-medicine pre-Series A assets · Public grant/disclosure data only · Excluded from v11 verified M&A counts (n=61).",
    );
    expect(watchlistNoteCountLabel(2, 4)).toBe("2 of 4 notes");
  });

  it("keeps unused taxonomy values and shows two badges on a card", () => {
    expect(WATCHLIST_INDICATIONS).toContain("Endometriosis");
    expect(WATCHLIST_INDICATIONS).toContain("Autoimmune & Metabolic");
    expect(WATCHLIST_INDICATIONS).toContain("Multi-System Exposome & Aging");
    expect(WATCHLIST_STAGES).toContain("Pre-Spinout / Academic Lab");
    expect(
      PRECISION_WATCHLIST.find((row) => row.id === "duke-lynch-endometrial")
        ?.modality,
    ).toBe("MSI / Somatic ctDNA Liquid Biopsy");
    expect(pedigreeBadge(PRECISION_WATCHLIST[0]!)).toBe(
      "UArizona · $250K Award",
    );
    const card = readFileSync(
      path.join(ROOT, "src/components/watchlist/WatchlistCard.tsx"),
      "utf8",
    );
    expect(card.match(/<Badge\b/g)).toHaveLength(2);
    expect(card).toContain("border-dashed");
    expect(card).toContain("line-clamp-2");
    expect(card).toContain("profileFitLabel");
    const labels = readFileSync(
      path.join(ROOT, "src/lib/watchlist/pedigreeBadge.ts"),
      "utf8",
    );
    expect(labels).toContain("Profile fit:");
  });

  it("reads window.location.origin only inside the copy click handler", () => {
    const drawer = readFileSync(
      path.join(ROOT, "src/components/watchlist/WatchlistDrawer.tsx"),
      "utf8",
    );
    const at = drawer.indexOf("window.location.origin");
    expect(at).toBeGreaterThan(-1);
    expect(drawer.indexOf("window.location.origin", at + 1)).toBe(-1);
    expect(drawer.slice(at - 180, at)).toMatch(/onClick=\{/);
    expect(drawer).not.toContain("{ scroll: false }");
    expect(drawer).toContain('document.body.style.overflow = "hidden"');
    expect(drawer).toContain('event.key === "Escape"');
    expect(drawer).toContain("aria-modal");
    expect(drawer).toContain("overflow-x-auto");
    expect(drawer).toContain("WATCHLIST_PANELS");
    expect(drawer).toContain("w-full md:w-[min(42rem,100vw)]");
    const panels = readFileSync(
      path.join(ROOT, "src/lib/watchlist/watchlistQuery.ts"),
      "utf8",
    );
    expect(panels).toContain("Clinical & Biology");
    expect(panels).toContain("Payer & Regulatory");
    expect(panels).toContain("Acquirer Overlap");
    const page = readFileSync(
      path.join(ROOT, "src/components/watchlist/PrecisionWatchlist.tsx"),
      "utf8",
    );
    expect(page).not.toContain("window.location");
    expect(page).toContain("useWatchlistCommit");
    expect(page).not.toContain("lacuna-maekass.vercel.app");
    const commitHook = readFileSync(
      path.join(ROOT, "src/lib/watchlist/useWatchlistCommit.ts"),
      "utf8",
    );
    expect(commitHook).toContain("const qs = params.toString()");
    expect(commitHook).toContain("scroll: options?.scroll ?? false");
    const intelligence = readFileSync(
      path.join(ROOT, "src/app/sections/IntelligencePage.tsx"),
      "utf8",
    );
    expect(intelligence).toContain("<Suspense");
    expect(intelligence).toContain("PrecisionWatchlistFallback");
    const toggle = readFileSync(
      path.join(ROOT, "src/components/watchlist/IntelligenceViewSwitch.tsx"),
      "utf8",
    );
    expect(toggle).toContain("useWatchlistCommit");
    expect(toggle).toContain("[WATCHLIST_QUERY.view]: null");
    expect(toggle).toContain("[WATCHLIST_QUERY.candidate]: null");
    expect(toggle).not.toContain("window.location");
  });
});
