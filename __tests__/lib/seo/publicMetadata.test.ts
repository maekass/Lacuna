import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildPublicDatasetCensus } from "@/lib/data/publicDatasetCensus";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { getDealById } from "@/lib/deals";
import type { DealDetail } from "@/lib/deals/dealTypes";
import {
  BIOTHERANOSTICS_DOSSIER,
  BIOTHERANOSTICS_DOSSIER_PATH,
} from "@/lib/research/biotheranosticsDossier";
import {
  biotheranosticsPageInput,
  DEALS_PAGE,
  DEFAULT_TITLE,
  HOME_TITLE,
  INDEXABLE_WORKSPACE_PAGES,
  SITE_DESCRIPTION,
  TITLE_TEMPLATE,
} from "@/lib/seo/pageCopy";
import {
  dealPageMetadata,
  describeVerifiedDeal,
  explicitCitationUrl,
  NOINDEX_ROBOTS,
  noindexPageMetadata,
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
  OPERATIONS_SOCIAL_CARD,
  PAYER_OPS_SOCIAL_CARD,
  RESEARCH_SOCIAL_CARD,
  SHARED_SOCIAL_IMAGE,
} from "@/lib/seo/socialCards";
import {
  absoluteUrl,
  resolveSiteOrigin,
  SITE_ORIGIN,
  siteMetadataBase,
  SOURCE_LICENSE_URL,
  SUPPORTED_SITE_ORIGINS,
} from "@/lib/seo/siteUrl";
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
  OPERATIONS_SOCIAL_CARD,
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
  dealValueNote?: string;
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
      dealValueNote: options.dealValueNote,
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
      const expectedTitle = page.absoluteTitle
        ? { absolute: page.title }
        : page.title;
      const expectedSocialTitle = page.absoluteTitle
        ? { absolute: page.socialTitle }
        : page.socialTitle;
      expect(meta.title).toEqual(expectedTitle);
      expect(meta.description).toBe(page.description);
      expect(meta.alternates).toEqual({ canonical: absoluteUrl(page.path) });
      expect(meta.openGraph).toMatchObject({
        title: expectedSocialTitle,
        description: page.description,
        url: absoluteUrl(page.path),
        siteName: "Lacuna",
        type: "website",
      });
      expect(meta.twitter).toMatchObject({
        card: "summary_large_image",
        title: expectedSocialTitle,
        description: page.description,
      });
      expect(meta.openGraph).not.toHaveProperty("images");
      expect(meta.twitter).not.toHaveProperty("images");
      expect(positioningProblems(page.description)).toEqual([]);
      if (page.path === "/") {
        expect(page.title).toBe(
          "Lacuna | Women's Health M&A and Clinical Diligence",
        );
        expect(page.absoluteTitle).toBe(true);
      } else {
        expect(page.title).not.toMatch(/lacuna/i);
        expect(page.socialTitle).not.toMatch(/lacuna/i);
      }
      expect(meta.alternates).toEqual({ canonical: absoluteUrl(page.path) });
    }
  });

  it("gives the deals workspace the acquisition title and a self canonical", () => {
    expect(DEALS_PAGE.title).toBe(
      "Women's Health M&A & Acquisition Research",
    );
    expect(DEALS_PAGE.description).toBe(
      "Explore verified women's health acquisitions, disclosed deal values, acquirers, and source-linked transaction dossiers. A curated research sample, not a complete market census.",
    );
    expect(DEALS_PAGE.path).toBe("/deals");
    const meta = publicPageMetadata(DEALS_PAGE);
    expect(meta.alternates).toEqual({ canonical: absoluteUrl("/deals") });
    expect(meta.openGraph).toMatchObject({
      title: DEALS_PAGE.title,
      description: DEALS_PAGE.description,
      url: absoluteUrl("/deals"),
      siteName: "Lacuna",
      locale: "en_US",
      type: "website",
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: DEALS_PAGE.title,
      description: DEALS_PAGE.description,
    });
  });

  it("uses one production origin for the homepage, sitemap, and structured data", () => {
    expect(absoluteUrl("/")).toBe(SITE_ORIGIN);
    expect(absoluteUrl("/deals")).toBe(`${SITE_ORIGIN}/deals`);
    expect(absoluteUrl("/sitemap.xml")).toBe(`${SITE_ORIGIN}/sitemap.xml`);
    expect(siteMetadataBase().origin).toBe(SITE_ORIGIN);
    const home = publicPageMetadata(
      INDEXABLE_WORKSPACE_PAGES.find((page) => page.path === "/")!,
    );
    expect(home.alternates).toEqual({ canonical: SITE_ORIGIN });
    expect(home.openGraph).toMatchObject({ url: SITE_ORIGIN });
    expect(sitemap()[0]?.url).toBe(SITE_ORIGIN);
    expect(JSON.stringify(buildSiteJsonLd())).toContain(
      `"url":"${SITE_ORIGIN}"`,
    );
    const crumb = JSON.stringify(
      buildDealJsonLd(sampleDeal(), "2026-01-01"),
    );
    expect(crumb).toContain(`"item":"${SITE_ORIGIN}"`);
    expect(crumb).not.toContain(`${SITE_ORIGIN}/"`);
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

  it("puts the title template and homepage canonical in the right segments", () => {
    const layout = readFileSync(path.join(ROOT, "src/app/layout.tsx"), "utf8");
    expect(layout).toContain(`template: TITLE_TEMPLATE`);
    expect(layout).toContain(`default: HOME_TITLE`);
    expect(layout).not.toMatch(/canonical/);
    expect(layout).toContain("buildSiteJsonLd");
    expect(layout).toContain("images: [SHARED_SOCIAL_IMAGE]");
    expect(SHARED_SOCIAL_IMAGE.url).toBe("/lacuna-og.png");
    expect(TITLE_TEMPLATE).toBe("%s | Lacuna");
    expect(DEFAULT_TITLE).toBe(
      "Lacuna | Women's Health M&A and Clinical Diligence",
    );
    expect(HOME_TITLE).toBe(DEFAULT_TITLE);
    const home = readFileSync(
      path.join(ROOT, "src/app/(product)/page.tsx"),
      "utf8",
    );
    expect(home).toContain("publicPageMetadata(HOME_PAGE)");
  });

  it("noindexes prototype routes that previously inherited the public robots policy", () => {
    for (
      const file of [
        "src/app/(product)/research/oncology/claim-integrity/page.tsx",
        "src/app/(product)/research/oncology/claim-integrity/[id]/page.tsx",
        "src/app/(product)/research/oncology/claim-integrity/new/page.tsx",
        "src/app/(product)/research/evidence/page.tsx",
        "src/app/(product)/research/rnpv/page.tsx",
        "src/app/(product)/payer-ops/coding-review/page.tsx",
        "src/app/(product)/therapeutics/endometriosis/page.tsx",
        "src/app/(product)/deals/staging/[dealId]/page.tsx",
      ]
    ) {
      const source = readFileSync(path.join(ROOT, file), "utf8");
      expect(source).toContain("noindexPageMetadata");
      expect(source).not.toMatch(/· Lacuna|Lacuna ·/);
    }
    const hidden = noindexPageMetadata({
      title: "Evidence ask",
      description: "Scoped questions.",
      path: "/research/evidence",
    });
    expect(hidden.robots).toEqual(NOINDEX_ROBOTS);
    expect(hidden.openGraph).toMatchObject({
      title: "Evidence ask",
      url: absoluteUrl("/research/evidence"),
      siteName: "Lacuna",
      locale: "en_US",
    });
    expect(hidden.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Evidence ask",
      images: [SHARED_SOCIAL_IMAGE],
    });
    expect(hidden.openGraph).toMatchObject({
      images: [SHARED_SOCIAL_IMAGE],
    });
    expect(NOINDEX_ROBOTS).toMatchObject({
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    });
  });
});

describe("verified deal snippets", () => {
  it("calls a stored number a recorded amount and keeps its value note", () => {
    const note =
      "Estimated acquisition price ~$150-225M (not officially disclosed)";
    const description = describeVerifiedDeal(sampleDeal({
      dealValue: 225,
      dealValueNote: note,
      preDealValuation: 7777,
      computedPremium: 3.25,
      source: "See https://www.sec.gov/Archives/edgar/data/example.htm.",
    }));
    expect(description).toContain("Curated public-source Acquisition");
    expect(description).toContain("Target Co → Acquirer Co");
    expect(description).toContain("announced 2020-01-15");
    expect(description).toContain("Recorded amount $225M.");
    expect(description).toContain(note);
    expect(description).not.toContain("$225M disclosed");
    expect(description).toContain("Recorded sector: Diagnostics");
    expect(description).not.toContain("7777");
    expect(description).not.toContain("3.25");
    expect(description).not.toContain("must stay off the card");
  });

  it("does not call an unqualified stored number disclosed", () => {
    const description = describeVerifiedDeal(sampleDeal({ dealValue: 230 }));
    expect(description).toContain("Recorded amount $230M.");
    expect(description).toContain(
      "The row does not say what that amount includes.",
    );
    expect(description).not.toMatch(/disclosed/i);
  });

  it("does not invent a dollar amount when the price is absent", () => {
    const description = describeVerifiedDeal(sampleDeal());
    expect(description).toContain("No numeric amount is recorded.");
    expect(description).not.toMatch(/\$\d/);
    expect(description).not.toMatch(/disclosed/i);
  });

  it("keeps an unknown dossier out of the index", () => {
    const missing = dealPageMetadata(null);
    expect(missing.robots).toEqual(NOINDEX_ROBOTS);
    expect(missing.title).toBe("Deal not found");
    expect(missing.openGraph).toMatchObject({ title: "Deal not found" });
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
    const serialized = serializeJsonLd({
      name: "</script><script>",
      note: "line\u2028sep\u2029",
    });
    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain("\u2028");
    expect(serialized).not.toContain("\u2029");
    expect(serialized).toContain("\\u003c");
  });

  it("describes the app without a commercial-terminal category", () => {
    const graph = buildSiteJsonLd();
    const text = JSON.stringify(graph);
    const nodes = graph["@graph"] as Array<Record<string, unknown>>;
    const app = nodes.find((node) => node["@type"] === "WebApplication");
    expect(app).toMatchObject({
      name: "Lacuna",
      alternateName: "Lacuna: Women's Health M&A Intelligence",
      url: SITE_ORIGIN,
      applicationCategory: "EducationalApplication",
      isAccessibleForFree: true,
      license: SOURCE_LICENSE_URL,
      creator: { "@id": `${SITE_ORIGIN}/#author` },
      author: { "@id": `${SITE_ORIGIN}/#author` },
    });
    expect(String(app?.description)).toContain(SITE_DESCRIPTION);
    expect(String(app?.description)).toContain(
      "An independently developed research platform by Mae Kass.",
    );
    const website = nodes.find((node) => node["@type"] === "WebSite");
    expect(website).toMatchObject({
      name: "Lacuna",
      alternateName: "Lacuna: Women's Health M&A Intelligence",
    });
    const person = nodes.find((node) => node["@type"] === "Person");
    expect(person).toMatchObject({ name: "Mae Kass" });
    expect(text).toContain(SITE_DESCRIPTION);
    expect(text).not.toContain("Precision Medicine");
    expect(text).not.toContain("BusinessApplication");
    expect(text).not.toContain("FemTech");
    expect(text).not.toContain("Your Legal Name");
    expect(text).not.toMatch(
      /aggregateRating|reviewCount|"offers"|datePublished/i,
    );
    expect(nodes.filter((node) => node["@type"] === "WebApplication"))
      .toHaveLength(1);
    expect(nodes.filter((node) => node["@type"] === "WebSite")).toHaveLength(1);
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
    expect(text).toContain(DEALS_PAGE.title);
    expect(text).toContain(`"@id":"${SITE_ORIGIN}/#website"`);
    expect(text).not.toContain(SITE_DESCRIPTION);
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toContain("license");
    expect(text).not.toMatch(/aggregateRating|"offers"|datePublished/);
    expect(text).toContain(absoluteUrl("/deals"));
  });

  it("omits money, rationale, and invented citations from a deal article", () => {
    const deal = sampleDeal({
      dealValue: 230,
      preDealValuation: 7777,
      source: "Issuer presentation, 2020",
    });
    const text = JSON.stringify(buildDealJsonLd(deal, "2026-01-01"));
    expect(text).toContain("Acquirer Co Acquires Target Co: Deal Analysis");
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

  it("keeps a generated preview beside every indexable page", () => {
    const pages = [
      "src/app/(product)/page.tsx",
      "src/app/(product)/deals/page.tsx",
      "src/app/(product)/deals/[id]/page.tsx",
      "src/app/(product)/research/page.tsx",
      "src/app/(product)/research/biotheranostics/page.tsx",
      "src/app/(product)/methods/page.tsx",
      "src/app/(product)/methods/evals/page.tsx",
      "src/app/(product)/methods/operations/page.tsx",
      "src/app/(product)/intelligence/page.tsx",
      "src/app/(product)/consumer/page.tsx",
      "src/app/(product)/payer-ops/page.tsx",
    ];
    for (const file of pages) {
      const source = readFileSync(path.join(ROOT, file), "utf8");
      expect(source).toMatch(/publicPageMetadata|dealPageMetadata/);
      const image = readFileSync(
        path.join(ROOT, path.dirname(file), "opengraph-image.tsx"),
        "utf8",
      );
      expect(image).toMatch(/renderWorkspaceOgImage/);
      expect(image).not.toMatch(/images:\s*\[/);
    }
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

  it("lets intel.kass.fund own canonicals when configured, and ignores other hosts", () => {
    expect(SUPPORTED_SITE_ORIGINS).toContain("https://intel.kass.fund");
    expect(resolveSiteOrigin("https://intel.kass.fund")).toBe(
      "https://intel.kass.fund",
    );
    expect(resolveSiteOrigin("https://intel.kass.fund/")).toBe(
      "https://intel.kass.fund",
    );
    expect(resolveSiteOrigin("https://example.com")).toBe(
      "https://lacuna-maekass.vercel.app",
    );
    expect(resolveSiteOrigin(undefined)).toBe(
      "https://lacuna-maekass.vercel.app",
    );
  });

  it("keeps an unofficial estimate and a product-line target accurate", () => {
    const dataset = getStaticVerifiedDataset();
    const estimate = getDealById(dataset, "deal2");
    const productLine = getDealById(dataset, "deal50");
    expect(estimate?.acquisition.dealValueNote).toMatch(
      /not officially disclosed/i,
    );
    expect(productLine?.acquisition.dealType).toBe("Asset Acquisition");
    const estimateText = describeVerifiedDeal(estimate!);
    expect(estimateText).toContain("Recorded amount $225M.");
    expect(estimateText).toContain(estimate!.acquisition.dealValueNote!);
    expect(estimateText).not.toContain("$225M disclosed");
    const article = JSON.stringify(
      buildDealJsonLd(productLine!, dataset.provenance.lastUpdated),
    );
    expect(article).toContain(
      '"@type":"Thing","name":"Ethicon GYNECARE TVT Products"',
    );
    expect(article).toContain(
      '"@type":"Organization","name":"Caldera Medical"',
    );
    expect(article).not.toContain(
      '"@type":"Organization","name":"Ethicon GYNECARE TVT Products"',
    );
    expect(article).not.toMatch(/\$\d/);
  });
});
