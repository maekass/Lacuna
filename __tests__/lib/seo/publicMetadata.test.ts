import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildPublicDatasetCensus } from "@/lib/data/publicDatasetCensus";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { getDealById } from "@/lib/deals";
import type { DealDetail } from "@/lib/deals/dealTypes";
import { BASIS_NOT_RECORDED } from "@/lib/data/valueBasisLabel";
import {
  BIOTHERANOSTICS_DOSSIER,
  BIOTHERANOSTICS_DOSSIER_PATH,
} from "@/lib/research/biotheranosticsDossier";
import {
  biotheranosticsPageInput,
  INDEXABLE_WORKSPACE_PAGES,
  SITE_DESCRIPTION,
} from "@/lib/seo/pageCopy";
import {
  dealPageMetadata,
  describeVerifiedDeal,
  explicitCitationUrl,
  NOINDEX_ROBOTS,
  publicPageMetadata,
} from "@/lib/seo/publicMetadata";
import {
  BIOTHERANOSTICS_SOCIAL_CARD,
  CONSUMER_SOCIAL_CARD,
  DEALS_SOCIAL_CARD,
  HOME_SOCIAL_CARD,
  INTELLIGENCE_SOCIAL_CARD,
  METHODS_EVALS_SOCIAL_CARD,
  METHODS_SOCIAL_CARD,
  PAYER_OPS_SOCIAL_CARD,
  RESEARCH_SOCIAL_CARD,
} from "@/lib/seo/socialCards";
import { absoluteUrl, SITE_ORIGIN } from "@/lib/seo/siteUrl";
import sitemap from "@/app/sitemap";
import {
  buildBiotheranosticsJsonLd,
  buildDealJsonLd,
  buildSiteJsonLd,
  buildWorkspaceCollectionJsonLd,
  serializeJsonLd,
} from "@/lib/seo/structuredData";

const ROOT = path.resolve(__dirname, "../../..");

const SOCIAL_CARDS = [
  HOME_SOCIAL_CARD,
  DEALS_SOCIAL_CARD,
  RESEARCH_SOCIAL_CARD,
  METHODS_SOCIAL_CARD,
  METHODS_EVALS_SOCIAL_CARD,
  INTELLIGENCE_SOCIAL_CARD,
  CONSUMER_SOCIAL_CARD,
  PAYER_OPS_SOCIAL_CARD,
  BIOTHERANOSTICS_SOCIAL_CARD,
];

function hasNegatedTerm(text: string, term: string): boolean {
  return new RegExp(`not\\s+(?:a|an)\\b[^.\\n]{0,80}\\b${term}\\b`, "i").test(
    text,
  );
}

function positioningProblems(text: string): string[] {
  const lower = text.toLowerCase();
  const problems: string[] = [];
  if (/\bforecasts?\b/.test(lower) && !hasNegatedTerm(text, "forecast")) {
    problems.push("forecast");
  }
  if (
    lower.includes("investment recommendation") &&
    !hasNegatedTerm(text, "investment recommendation")
  ) {
    problems.push("recommendation");
  }
  if (
    lower.includes("market census") &&
    !hasNegatedTerm(text, "market census")
  ) {
    problems.push("census");
  }
  if (
    /fit score|acquirer landscape|complete coverage|price target|buy rating/
      .test(lower)
  ) {
    problems.push("overclaim");
  }
  return problems;
}

function sampleDeal(options: {
  dealValue?: number;
  source?: string;
  preDealValuation?: number;
  computedPremium?: number;
  closedDate?: string;
} = {}): DealDetail {
  return {
    acquisition: {
      id: "deal-test",
      targetId: "target",
      acquirerId: "acquirer",
      targetName: "Target Co",
      acquirerName: "Acquirer Co",
      announcedDate: "2020-01-15",
      closedDate: options.closedDate,
      dealValue: options.dealValue,
      dealType: "Acquisition",
      source: options.source ?? "Company press release, January 2020",
      strategicRationale: "Recorded rationale that must stay off the card.",
      preDealValuation: options.preDealValuation,
      computedPremium: options.computedPremium,
    },
    target: {
      id: "target",
      name: "Target Co",
      sector: "Diagnostics",
      stage: "Commercial",
    },
    acquirer: {
      id: "acquirer",
      name: "Acquirer Co",
      sector: "Healthcare",
      hq: "Boston, MA",
    },
  } as DealDetail;
}

describe("public page metadata", () => {
  it("points each indexable workspace at its own canonical and social card", () => {
    for (const page of INDEXABLE_WORKSPACE_PAGES) {
      const meta = publicPageMetadata(page);
      expect(meta.title).toBe(page.title);
      expect(meta.description).toBe(page.description);
      expect(meta.alternates).toEqual({ canonical: page.path });
      expect(meta.openGraph).toMatchObject({
        title: page.socialTitle,
        description: page.description,
        url: absoluteUrl(page.path),
        siteName: "Lacuna",
        type: "website",
      });
      expect(meta.twitter).toMatchObject({
        card: "summary_large_image",
        title: page.socialTitle,
        description: page.description,
      });
      expect(positioningProblems(page.description)).toEqual([]);
    }
  });

  it("describes the site as a curated research workspace", () => {
    expect(SITE_DESCRIPTION).toMatch(/curated/i);
    expect(SITE_DESCRIPTION).toMatch(/not a market census/i);
    expect(positioningProblems(SITE_DESCRIPTION)).toEqual([]);
  });

  it("keeps the dossier review status on the public snippet", () => {
    const input = biotheranosticsPageInput();
    expect(input.path).toBe(BIOTHERANOSTICS_DOSSIER_PATH);
    expect(input.description).toContain(BIOTHERANOSTICS_DOSSIER.reviewStatus);
    expect(input.openGraphType).toBe("article");
    expect(positioningProblems(input.description)).toEqual([]);
  });

  it("does not let the root layout canonicalize every route to /", () => {
    const layout = readFileSync(path.join(ROOT, "src/app/layout.tsx"), "utf8");
    expect(layout).not.toMatch(/canonical:\s*"\/"/);
    expect(layout).toContain("buildSiteJsonLd");
  });

  it("noindexes prototype routes that previously inherited the public robots policy", () => {
    for (
      const file of [
        "src/app/(product)/research/oncology/claim-integrity/[id]/page.tsx",
        "src/app/(product)/research/oncology/claim-integrity/new/page.tsx",
        "src/app/(product)/research/evidence/page.tsx",
        "src/app/(product)/research/rnpv/page.tsx",
        "src/app/(product)/therapeutics/endometriosis/page.tsx",
        "src/app/(product)/deals/staging/[dealId]/page.tsx",
      ]
    ) {
      const source = readFileSync(path.join(ROOT, file), "utf8");
      expect(source).toContain("NOINDEX_ROBOTS");
    }
    expect(NOINDEX_ROBOTS).toMatchObject({
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    });
  });
});

describe("verified deal snippets", () => {
  it("states a disclosed price with the missing-basis note and skips other figures", () => {
    const description = describeVerifiedDeal(sampleDeal({
      dealValue: 230,
      preDealValuation: 7777,
      computedPremium: 3.25,
      source: "See https://www.sec.gov/Archives/edgar/data/example.htm.",
    }));
    expect(description).toContain("Curated public-source Acquisition");
    expect(description).toContain("Target Co → Acquirer Co");
    expect(description).toContain("announced 2020-01-15");
    expect(description).toContain("$230M disclosed");
    expect(description).toContain(BASIS_NOT_RECORDED);
    expect(description).toContain("Recorded sector: Diagnostics");
    expect(description).not.toContain("7777");
    expect(description).not.toContain("3.25");
    expect(description).not.toContain("must stay off the card");
    expect(positioningProblems(description)).toEqual([]);
  });

  it("does not invent a dollar amount when the price is absent", () => {
    const description = describeVerifiedDeal(sampleDeal());
    expect(description).toContain("Value undisclosed.");
    expect(description).not.toMatch(/\$\d/);
  });

  it("keeps an unknown dossier out of the index", () => {
    expect(dealPageMetadata(null).robots).toEqual(NOINDEX_ROBOTS);
  });

  it("uses only an http(s) URL already written in the source", () => {
    expect(explicitCitationUrl("Company press release, 2020")).toBeUndefined();
    expect(explicitCitationUrl("sec.gov/Archives/edgar/data/1"))
      .toBeUndefined();
    expect(
      explicitCitationUrl(
        "8-K filed at https://www.sec.gov/Archives/edgar/data/1/filing.htm.",
      ),
    ).toBe("https://www.sec.gov/Archives/edgar/data/1/filing.htm");
  });
});

describe("public structured data", () => {
  it("escapes markup in JSON-LD", () => {
    expect(serializeJsonLd({ name: "</script><script>" })).not.toContain("<");
  });

  it("describes the app without a commercial-terminal category", () => {
    const text = JSON.stringify(buildSiteJsonLd());
    expect(text).toContain(SITE_DESCRIPTION);
    expect(text).toContain("EducationalApplication");
    expect(text).not.toContain("Precision Medicine");
    expect(text).not.toContain("BusinessApplication");
    expect(text).not.toContain("FemTech");
  });

  it("counts a workspace from the census and does not add a price", () => {
    const census = buildPublicDatasetCensus(getStaticVerifiedDataset());
    const text = JSON.stringify(
      buildWorkspaceCollectionJsonLd(census, "med_biotech", "/deals"),
    );
    expect(text).toContain(
      `${census.medBiotech.acquisitionCount} verified`,
    );
    expect(text).toContain(
      `${census.curated.acquisitionCount} verified`,
    );
    expect(text).toContain(census.consumerHealth.label);
    expect(text).toContain("Not a complete market census or a forecast.");
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toContain("license");
    expect(text).toContain(absoluteUrl("/deals"));
  });

  it("omits money, rationale, and invented citations from a deal article", () => {
    const deal = sampleDeal({
      dealValue: 230,
      preDealValuation: 7777,
      source: "Issuer presentation, 2020",
    });
    const text = JSON.stringify(buildDealJsonLd(deal, "2026-01-01"));
    expect(text).toContain("Target Co → Acquirer Co");
    expect(text).toContain("2020-01-15");
    expect(text).toContain("2026-01-01");
    expect(text).toContain(absoluteUrl("/deals/deal-test"));
    expect(text).not.toContain('"dealValue"');
    expect(text).not.toContain("7777");
    expect(text).not.toContain("must stay off the card");
    expect(text).not.toContain('"citation"');
    expect(text).toContain("BreadcrumbList");
  });

  it("keeps an explicit source URL as the citation", () => {
    const deal = sampleDeal({
      source: "https://www.sec.gov/Archives/edgar/data/1/filing.htm",
      closedDate: "2020-04-01",
    });
    const text = JSON.stringify(buildDealJsonLd(deal, "2026-01-01"));
    expect(text).toContain(
      "https://www.sec.gov/Archives/edgar/data/1/filing.htm",
    );
    expect(text).toContain("2020-04-01");
  });

  it("marks the evidence dossier as still awaiting specialist review", () => {
    const text = JSON.stringify(buildBiotheranosticsJsonLd());
    expect(text).toContain(BIOTHERANOSTICS_DOSSIER.reviewStatus);
    expect(text).toContain(BIOTHERANOSTICS_DOSSIER.checkedAt);
    expect(text).toContain(absoluteUrl(BIOTHERANOSTICS_DOSSIER_PATH));
  });

  it("lists every indexable workspace in the sitemap and no social overclaim", () => {
    const urls = sitemap().map((entry) => entry.url);
    for (const page of INDEXABLE_WORKSPACE_PAGES) {
      expect(urls).toContain(absoluteUrl(page.path));
    }
    for (const card of SOCIAL_CARDS) {
      const text = `${card.title} ${card.subtitle} ${card.alt} ${
        card.tags.join(" ")
      }`;
      expect(positioningProblems(text)).toEqual([]);
    }
    expect(SITE_ORIGIN).toBe("https://lacuna-maekass.vercel.app");
  });

  it("matches a disclosed and an undisclosed row from the curated file", () => {
    const dataset = getStaticVerifiedDataset();
    const disclosed = dataset.acquisitions.find((row) =>
      typeof row.dealValue === "number"
    );
    const undisclosed = dataset.acquisitions.find((row) =>
      typeof row.dealValue !== "number"
    );
    expect(disclosed).toBeDefined();
    expect(undisclosed).toBeDefined();
    const disclosedDeal = getDealById(dataset, disclosed!.id);
    const undisclosedDeal = getDealById(dataset, undisclosed!.id);
    expect(disclosedDeal).not.toBeNull();
    expect(undisclosedDeal).not.toBeNull();
    expect(describeVerifiedDeal(disclosedDeal!)).toContain(
      `$${disclosed!.dealValue}M disclosed`,
    );
    expect(describeVerifiedDeal(undisclosedDeal!)).toContain(
      "Value undisclosed.",
    );
    expect(describeVerifiedDeal(undisclosedDeal!)).not.toMatch(/\$\d/);
  });
});
