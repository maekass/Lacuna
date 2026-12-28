import { describe, expect, it } from "vitest";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import {
  buildEvidenceLadder,
  CONSUMER_FEATURED_DEAL_ID,
  FEATURED_DEAL_ID,
  getDealById,
  getDealDetailView,
} from "@/lib/deals";
import { closeDurationDays, premiumPercent } from "@/lib/deals/dealTiming";
import { inferSourceUrl, isEdgarLocatorUrl } from "@/lib/deals/inferSourceUrl";
import { formatDealDate } from "@/lib/deals/formatDealDate";
import { citationOrigin } from "@/lib/deals/citationOrigin";
import { isResearchHeuristicCitation } from "@/lib/deals/researchHeuristicCitation";

describe("evidence ladder", () => {
  const dataset = getStaticVerifiedDataset();
  const deal = getDealById(dataset, FEATURED_DEAL_ID);

  it("classifies Biotheranostics sources and promotes the 8-K to primary", () => {
    expect(deal).not.toBeNull();
    const ladder = buildEvidenceLadder(deal!);
    expect(ladder.runs.some((r) => r.citation.includes("Hologic"))).toBe(true);
    expect(ladder.runs.some((r) => r.tier === "primary")).toBe(true);
    expect(ladder.hasDualSource).toBe(false);
    expect(ladder.sameIssuerDisclosures).toBe(true);
    expect(ladder.transactionPartyDisclosures).toBe(false);
    expect(ladder.pressOnly).toBe(false);
    expect(
      ladder.limitations.some((line) =>
        /independent author/.test(line) && /same issuer/.test(line)
      ),
    ).toBe(true);
    expect(ladder.priceDisclosed).toBe(true);
    const filing = ladder.runs.find((r) => r.tier === "primary");
    expect(filing?.url).toContain("sec.gov");
    expect(filing?.url).toContain("HOLX");
    expect(filing?.urlKind).toBe("edgar_locator");
  });

  it("does not let research affinity citations create dual-source", () => {
    expect(deal).not.toBeNull();
    const mixed = {
      ...deal!,
      acquisition: {
        ...deal!.acquisition,
        source:
          "Hologic 8-K filing, SEC EDGAR; keyword affinity crosswalk (HLTH 2022)",
        preDealValuationSource: undefined,
      },
    };
    const ladder = buildEvidenceLadder(mixed);
    expect(ladder.primaryCount).toBe(1);
    expect(ladder.hasDualSource).toBe(false);
    expect(ladder.limitations.some((line) => /affinity/.test(line))).toBe(
      true,
    );
  });

  it("does not treat two press wires as dual-source", () => {
    expect(deal).not.toBeNull();
    const pressOnlyDeal = {
      ...deal!,
      acquisition: {
        ...deal!.acquisition,
        source:
          "Hologic investor relations press release (Jan 5, 2021); Business Wire (Feb 22, 2021)",
        preDealValuationSource: undefined,
      },
    };
    const ladder = buildEvidenceLadder(pressOnlyDeal);
    expect(ladder.runs.length).toBeGreaterThanOrEqual(2);
    expect(ladder.primaryCount).toBe(0);
    expect(ladder.hasDualSource).toBe(false);
    expect(ladder.pressOnly).toBe(true);
  });

  it("does not treat a pre-deal market-cap citation as acquisition corroboration", () => {
    expect(deal).not.toBeNull();
    const mixed = {
      ...deal!,
      acquisition: {
        ...deal!.acquisition,
        source: "Hologic 8-K filing, SEC EDGAR",
        preDealValuationSource:
          "NASDAQ market capitalization, July 2020 (pre-merger announcement)",
      },
    };
    const ladder = buildEvidenceLadder(mixed);
    expect(ladder.runs).toHaveLength(1);
    expect(ladder.runs[0]?.citation).toContain("8-K");
    expect(
      ladder.runs.some((r) => /NASDAQ market capitalization/i.test(r.citation)),
    ).toBe(false);
    expect(ladder.hasDualSource).toBe(false);
    expect(ladder.sameIssuerDisclosures).toBe(false);
    expect(
      ladder.limitations.some((line) =>
        /do not corroborate the acquisition/.test(line)
      ),
    ).toBe(true);
  });

  it("counts a recognized outside outlet as the independent author", () => {
    expect(deal).not.toBeNull();
    const corroborated = {
      ...deal!,
      acquisition: {
        ...deal!.acquisition,
        source:
          "Hologic 8-K filing, SEC EDGAR; Fierce Healthcare coverage of the agreement",
      },
    };
    const ladder = buildEvidenceLadder(corroborated);
    expect(ladder.hasDualSource).toBe(true);
    expect(ladder.sameIssuerDisclosures).toBe(false);
  });

  it("keeps MassDevice coverage on deal28 as dual-source", () => {
    const nvision = getDealById(dataset, "deal28");
    expect(nvision).not.toBeNull();
    const ladder = buildEvidenceLadder(nvision!);
    const massDevice = ladder.runs.find((run) =>
      /MassDevice/.test(run.citation)
    );
    expect(massDevice?.citation).toBe("MassDevice deal coverage");
    expect(citationOrigin(massDevice!.citation, {
      acquirerName: nvision!.acquirer.name,
      targetName: nvision!.target.name,
    })).toBe("independent");
    expect(ladder.primaryCount).toBeGreaterThan(0);
    expect(ladder.hasDualSource).toBe(true);
    expect(ladder.sameIssuerDisclosures).toBe(false);
    expect(
      ladder.limitations.some((line) => /Single-source or weak/.test(line)),
    ).toBe(false);
  });

  it("treats the Hologic 8-K plus MassDevice as dual-source on deal46", () => {
    const stake = getDealById(dataset, "deal46");
    expect(stake).not.toBeNull();
    const ladder = buildEvidenceLadder(stake!);
    expect(ladder.runs.some((run) => /MassDevice/.test(run.citation))).toBe(
      true,
    );
    expect(ladder.runs.some((run) => /SEC EDGAR 8-K/.test(run.citation))).toBe(
      true,
    );
    expect(ladder.primaryCount).toBeGreaterThan(0);
    expect(ladder.hasDualSource).toBe(true);
    expect(ladder.pressOnly).toBe(false);
  });

  it("keeps CLP Magazine coverage on deal60 as dual-source", () => {
    const assets = getDealById(dataset, "deal60");
    expect(assets).not.toBeNull();
    const ladder = buildEvidenceLadder(assets!);
    const clp = ladder.runs.find((run) => /CLP Magazine/.test(run.citation));
    expect(clp?.citation).toContain("clpmag.com");
    const parties = {
      acquirerName: assets!.acquirer.name,
      targetName: assets!.target.name,
    };
    expect(citationOrigin(clp!.citation, parties)).toBe("independent");
    expect(citationOrigin(
      "https://clpmag.com/lab-management/company-news/labcorp-acquires-bioreference-health-assets-4kscore-test/",
      parties,
    )).toBe("independent");
    const issuerRelease = ladder.runs.find((run) =>
      /ir\.labcorp\.com/.test(run.citation)
    );
    expect(citationOrigin(issuerRelease!.citation, parties)).toBe("party");
    expect(ladder.primaryCount).toBeGreaterThan(0);
    expect(ladder.hasDualSource).toBe(true);
    expect(ladder.sameIssuerDisclosures).toBe(false);
    expect(
      ladder.limitations.some((line) => /Single-source or weak/.test(line)),
    ).toBe(false);
  });

  it("keeps Organon closing-filing and Therabody release URLs on their citation cards", () => {
    const organon = getDealById(dataset, "deal62");
    expect(organon).not.toBeNull();
    const organonLadder = buildEvidenceLadder(organon!);
    const closing = organonLadder.runs.find((run) =>
      run.citation.includes("d269449d8k.htm")
    );
    expect(closing?.tier).toBe("primary");
    expect(closing?.url).toContain(
      "https://www.sec.gov/Archives/edgar/data/1821825/000119312526493929/d269449d8k.htm",
    );
    expect(closing?.urlKind).toBe("direct");
    expect(
      organonLadder.runs.some((run) =>
        run.url?.includes("browse-edgar") &&
        /SUNPHARMA|Sun Pharma/i.test(run.url)
      ),
    ).toBe(false);
    const exhibit = organonLadder.runs.find((run) =>
      run.citation.includes("d38652dex991.htm")
    );
    expect(exhibit?.url).toContain("d38652dex991.htm");

    const therabody = getDealById(dataset, "deal74");
    expect(therabody).not.toBeNull();
    const therabodyLadder = buildEvidenceLadder(therabody!);
    const release = therabodyLadder.runs.find((run) =>
      /Therabody company announcement/.test(run.citation)
    );
    expect(release?.url).toContain(
      "https://www.therabody.com/blogs/news/therabody-acquires-embr-labs-thermal-technology-marking-the-next-chapter-in-its-commitment-to-womens-health",
    );
  });

  it("labels buyer and target filings as transaction parties, not one issuer", () => {
    for (const id of ["deal51", "deal20"]) {
      const deal = getDealById(dataset, id);
      expect(deal).not.toBeNull();
      const ladder = buildEvidenceLadder(deal!);
      expect(ladder.primaryCount).toBeGreaterThan(0);
      expect(ladder.hasDualSource).toBe(false);
      expect(ladder.sameIssuerDisclosures).toBe(false);
      expect(ladder.transactionPartyDisclosures).toBe(true);
      expect(
        ladder.limitations.some((line) =>
          /buyer and the target/.test(line) && /not one issuer/.test(line)
        ),
      ).toBe(true);
    }
  });

  it("does not treat a deal title that names both parties as two issuers", () => {
    for (const id of ["deal4", "deal19", "deal43"]) {
      const deal = getDealById(dataset, id);
      expect(deal).not.toBeNull();
      const ladder = buildEvidenceLadder(deal!);
      expect(ladder.transactionPartyDisclosures).toBe(false);
      expect(ladder.hasDualSource).toBe(false);
    }
    const exact = getDealById(dataset, "deal43");
    expect(buildEvidenceLadder(exact!).sameIssuerDisclosures).toBe(true);
  });
});

describe("research heuristic citations", () => {
  it("recognizes cited_* / affinity copy and ignores deal filings", () => {
    expect(isResearchHeuristicCitation("keyword affinity crosswalk")).toBe(
      true,
    );
    expect(isResearchHeuristicCitation("cited_survey_2022 HLTH baseline"))
      .toBe(true);
    expect(isResearchHeuristicCitation("Hologic 8-K filing, SEC EDGAR"))
      .toBe(false);
  });
});

describe("deal timing and source locators", () => {
  it("counts calendar days from announcement to close", () => {
    expect(closeDurationDays("2021-01-05", "2021-02-22")).toBe(48);
    expect(closeDurationDays("2021-01-05")).toBeNull();
  });

  it("converts a 1.35× multiple to a 35% premium", () => {
    expect(premiumPercent(1.35)).toBeCloseTo(35);
  });

  it("builds an EDGAR locator from ticker + 8-K citation", () => {
    const url = inferSourceUrl(
      "Hologic 8-K filing, SEC EDGAR — implied pre-deal valuation",
      "HOLX",
    );
    expect(url).toContain("sec.gov");
    expect(url).toContain("HOLX");
    expect(url).toContain("8-K");
    expect(isEdgarLocatorUrl(url!)).toBe(true);
  });

  it("formats verified ISO dates on the UTC calendar", () => {
    expect(formatDealDate("2021-01-05")).toBe("Jan 5, 2021");
    expect(formatDealDate("2021-02-22")).toBe("Feb 22, 2021");
  });
});

describe("formatDealBrief", () => {
  const dataset = getStaticVerifiedDataset();
  const view = getDealDetailView(dataset, FEATURED_DEAL_ID);

  it("includes source citation, premium, and filtered comps", () => {
    expect(view).not.toBeNull();
    const brief = view!.briefMarkdown;
    expect(brief).toContain("Biotheranostics");
    expect(brief).toContain("Hologic");
    expect(brief).toContain("Evidence ladder");
    expect(brief).toContain("not investment advice");
    expect(brief).toContain("Cited empowerment gaps");
    expect(brief).toContain("Hologic investor relations");
    expect(brief).toContain("Valuation peers");
    expect(brief).toContain("Premium: withheld.");
    expect(brief).toContain("implied");
    expect(brief).not.toContain("Premium: +35%");
    expect(brief).toContain("not proof of comparability");
    expect(brief).toContain("Close speed: 48 days");
    expect(brief).toContain("Immunomedics");
    expect(brief).toContain("clinical adjacency");
    expect(brief).toContain(
      "Entry into oncology growth market — Breast Cancer Index",
    );
    expect(brief).toContain("not an 8-K LLM summary");
    expect(brief).not.toMatch(/Last known valuation/);
    const peerBlock = brief.split("## Same-sector adjacency")[0];
    expect(peerBlock).not.toMatch(/Immunomedics → Gilead/);
  });
});

describe("getDealDetailView", () => {
  const dataset = getStaticVerifiedDataset();

  it("assembles the featured dossier without hydrating extras as peers", () => {
    const view = getDealDetailView(dataset, FEATURED_DEAL_ID);
    expect(view?.deal.acquisition.targetName).toBe("Biotheranostics");
    expect(view?.closeDays).toBe(48);
    expect(view?.deal.acquisition.dealValue).toBe(230);
    expect(view?.deal.acquisition.computedPremium).toBeCloseTo(1.35);
    expect(view?.premiumMultiple).toBeNull();
    expect(view?.premiumAdmission.admissible).toBe(false);
    expect(view?.premiumAdmission.detail).toMatch(/implied/);
    expect(view?.readingGuide.diligence[0]).toMatch(
      /independent pre-acquisition/,
    );
    expect(view?.readingGuide.unknowns.some((line) => /implied/.test(line)))
      .toBe(true);
    expect(view?.comparables.some((c) => c.targetName === "Immunomedics"))
      .toBe(false);
    expect(
      view?.adjacencyNotPeers.some((c) => c.targetName === "Immunomedics"),
    ).toBe(true);
    expect(view?.announcedLabel).toBe("Jan 5, 2021");
    expect(view?.closedLabel).toBe("Feb 22, 2021");
    expect(view?.deal.target.lastKnownValuation).toBe(230);
    expect(view?.deal.acquisition.dealValue).toBe(230);
    expect(view?.targetLastKnownValuation).toBeNull();
    const peerIds = new Set(view!.comparables.map((c) => c.id));
    const adjacencyIds = new Set(view!.adjacencyNotPeers.map((c) => c.id));
    expect(
      view!.acquirerDeals.every((c) =>
        !peerIds.has(c.id) && !adjacencyIds.has(c.id)
      ),
    ).toBe(true);
    expect(
      view!.acquirerDeals.some((c) => c.targetName === "Endomagnetics"),
    ).toBe(false);
    expect(view?.provenanceLine).toContain("verified dataset");
    expect(view?.provenanceLine).toContain("Verify independently");
    expect(view?.deal.acquisition.strategicRationale).toBe(
      dataset.acquisitions.find((row) => row.id === FEATURED_DEAL_ID)
        ?.strategicRationale,
    );
    expect(view?.deal.acquisition.strategicRationale).toContain(
      "Breast Cancer Index",
    );
    expect(
      view?.empowerment.matchedDimensions.every((m) =>
        m.targetMatchTier === "curated"
      ),
    ).toBe(true);
    expect(view?.empowerment.hasDirectMatch).toBe(true);
    expect(view?.regulatoryCitations).toEqual([]);
    expect(view?.briefMarkdown).not.toMatch(
      /ClinicalTrials\.gov|openFDA|CPT /,
    );
  });

  it("shows lastKnownValuation only when it is sourced and distinct from deal price", () => {
    const foundation = getDealDetailView(dataset, "deal21");
    expect(foundation?.deal.acquisition.targetName).toBe("Foundation Medicine");
    expect(foundation?.deal.acquisition.dealValue).toBe(2400);
    expect(foundation?.targetLastKnownValuation?.value).toBe(5300);
    expect(foundation?.targetLastKnownValuation?.source).toMatch(/5\.3B/);
    expect(foundation?.briefMarkdown).toContain(
      "Last known valuation: $5,300M",
    );
    expect(foundation?.briefMarkdown).toContain(
      foundation!.targetLastKnownValuation!.source,
    );
  });

  it("dates Livongo to Teladoc's Aug 5, 2020 announcement 8-K, not a pre-deal market cap", () => {
    const livongo = getDealById(dataset, CONSUMER_FEATURED_DEAL_ID);
    expect(livongo?.acquisition.targetName).toBe("Livongo Health");
    expect(livongo?.acquisition.announcedDate).toBe("2020-08-05");
    expect(livongo?.acquisition.closedDate).toBe("2020-10-30");
    expect(livongo?.acquisition.source).toMatch(/Aug 5, 2020/);
    expect(livongo?.acquisition.source).not.toMatch(/July 2020/);
    const ladder = buildEvidenceLadder(livongo!);
    expect(
      ladder.runs.some((r) => /NASDAQ market capitalization/i.test(r.citation)),
    ).toBe(false);
    expect(ladder.primaryCount).toBeGreaterThanOrEqual(1);
    expect(ladder.hasDualSource).toBe(false);
    expect(ladder.sameIssuerDisclosures).toBe(true);
    expect(ladder.transactionPartyDisclosures).toBe(false);
    expect(ladder.limitations.some((line) => /NASDAQ/.test(line))).toBe(true);
    const view = getDealDetailView(dataset, CONSUMER_FEATURED_DEAL_ID);
    expect(view?.announcedLabel).toBe("Aug 5, 2020");
    expect(view?.closedLabel).toBe("Oct 30, 2020");
  });
});
