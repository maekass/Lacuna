/**
 * Cited catalog of catalytic capital vehicles.
 *
 * Amounts are the words on the page. A stated goal is never stored as money
 * received. Conflicting counts stay side by side. This module does not feed
 * deal economics, valuation, or health-economics code.
 */

export const CATALYTIC_CATALOG_LABEL =
  "Descriptive Capital Catalog — Not Investment Advice";

export const CATALYTIC_NON_ADVICE =
  "Not a forecast. Not a valuation input. Not investment advice. Figures are sentences from the cited page. A silent field says not stated. Conflicting counts are not averaged or added together.";

export const CATALYTIC_REVIEWED_AT = "2026-12-08";

export type CatalyticFigureRole =
  | "target-size"
  | "committed-amount"
  | "vehicle-amount"
  | "round-size"
  | "count"
  | "outcome"
  | "structure";

export const CATALYTIC_ROLE_LABELS: Record<CatalyticFigureRole, string> = {
  "target-size": "Stated goal",
  "committed-amount": "Received or invested",
  "vehicle-amount": "Vehicle amount",
  "round-size": "Round size",
  count: "Count",
  outcome: "Mission outcome",
  structure: "Structure",
};

export interface CatalyticCitation {
  id: string;
  label: string;
  href: string;
  supports: string;
  reviewedAt: string;
}

export interface CatalyticFigure {
  id: string;
  role: CatalyticFigureRole;
  statement: string;
  citationId: string;
  /** Date the source states, a report year, or "undated". */
  asOf: string;
}

export type RecyclesReturns =
  | {
    status: "stated";
    quote: string;
    citationId: string;
    asOf: string;
  }
  | { status: "not-stated" };

export interface CatalyticVehicle {
  id: string;
  name: string;
  /** Oncology reference. Not a women's-health vehicle. */
  referenceCase: boolean;
  vehicleType: string;
  parentOrganization: string;
  capitalSource: string;
  recyclesReturns: RecyclesReturns;
  nonFinancialSupport: string;
  missionOutcome: string;
  selfReported: boolean;
  citationIds: readonly string[];
  figures: readonly CatalyticFigure[];
  /** Fields the sources do not answer. Rendered as "not stated". */
  silences: readonly string[];
}

export const CATALYTIC_CITATIONS: readonly CatalyticCitation[] = [
  {
    id: "mif-blog-2025-10-15",
    label: "MMRF — Why the Myeloma Investment Fund is more important than ever",
    href:
      "https://themmrf.org/mmrf-blogs/why-the-myeloma-investment-fund-is-more-important-than-ever/",
    supports:
      "Published 15 October 2025 and still carrying these sentences when read 8 December 2026 (page modified 24 September 2026): venture philanthropy arm, six treatments, $23 million, 20 companies, two-to-fourfold return, data access and connections, and a plan to reinvest returns.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
  {
    id: "mif-donor-2025",
    label: "MMRF 2025 Donor Impact Report",
    href:
      "https://themmrf.org/wp-content/uploads/2026/09/DonorImpactReport2025-5.21.26.pdf",
    supports:
      "2025 report year. Highlights: $2.25 million in three companies, naming Umoja Biopharma and Stylus Medicine. Impact box: from 2019–2025, about $23 million, 20 companies, six treatments. The letter says two companies and does not restate the dollar amount. The PDF does not print a publication day.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
  {
    id: "mif-donor-2024",
    label: "MMRF 2024 Donor Impact Report",
    href:
      "https://themmrf.org/wp-content/uploads/2025/04/2024-MMRF-Donor-Impact-Report.pdf",
    supports:
      "2024 report year. Body: $6.05 million in 8 companies. The letter says five companies and does not restate the dollar amount. The PDF does not print a publication day.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
  {
    id: "mif-news-nammi-2024-08-06",
    label: "Myeloma Investment Fund news — Nammi Therapeutics Series B",
    href: "https://myelomainvestmentfund.org/news/",
    supports:
      "6 August 2024 item: a $1 million investment commitment in a $30 million Series B, and the phrase venture philanthropy subsidiary. Read on the news index 8 December 2026.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
  {
    id: "mif-portfolio",
    label: "Myeloma Investment Fund portfolio",
    href: "https://myelomainvestmentfund.org/portfolio/",
    supports:
      "Undated page. On 8 December 2026 the Active section had 17 company cards and the Exited section named Cullinan MICA, NexImmune, and Tidal Therapeutics. The page does not print those counts.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
  {
    id: "bcrf-ap-2026-10-06",
    label: "Associated Press via the Butler Eagle — BCRF Ventures",
    href:
      "https://www.butlereagle.com/20261006/breast-cancer-research-foundation-fund-launches-venture-philanthropy-fund/?print",
    supports:
      "Article dated 6 October 2026. BCRF's president unveiled the fund on 22 September 2026: a $100 million initiative and an $11 million donation from Karen and Rob Hale. The goal is to use earnings to back more companies.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
  {
    id: "milken-whn-2026-09-29",
    label: "Milken Institute — Women's Health Network steering committee",
    href:
      "https://milkeninstitute.org/content-hub/news-releases/milken-institute-womens-health-network-expands-steering-committee-drive-womens-health-forward",
    supports:
      "Release dated 29 September 2026. The Catalytic Philanthropic Fund is stated as $50–100 million, raised from philanthropic dollars, evergreen, and aimed at growth- and later-stage companies.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
  {
    id: "cif-womens-health",
    label: "Catalytic Impact Foundation — Women's and maternal health",
    href: "https://www.cifimpact.org/womenshealthimpact",
    supports:
      "Own page, read 8 December 2026. $1.85 million has no date on the page. 2026 equity prizes are stated at $100,000 and $50,000. Returns are described as reinvested.",
    reviewedAt: CATALYTIC_REVIEWED_AT,
  },
];

const NOT_STATED = "not stated";

export const CATALYTIC_VEHICLES: readonly CatalyticVehicle[] = [
  {
    id: "mif",
    name: "Myeloma Investment Fund",
    referenceCase: true,
    vehicleType: "Venture philanthropy arm",
    parentOrganization: "Multiple Myeloma Research Foundation",
    capitalSource:
      "The MMRF calls it its venture philanthropy arm. The invested-dollar source is not named beyond that.",
    recyclesReturns: {
      status: "stated",
      quote:
        "will soon become a self-sustaining, evergreen fund— reinvesting all the returns it generates into new companies and ideas",
      citationId: "mif-blog-2025-10-15",
      asOf: "2025-10-15",
    },
    nonFinancialSupport:
      "Strategic support, access to data, connections to investors, researchers, and pharma representatives, and board seats at many of the companies.",
    missionOutcome: "Helped advance six treatments to clinical trials.",
    selfReported: true,
    citationIds: [
      "mif-blog-2025-10-15",
      "mif-donor-2025",
      "mif-donor-2024",
      "mif-news-nammi-2024-08-06",
      "mif-portfolio",
    ],
    silences: [
      "Wholly owned subsidiary",
      "Whether the two-to-fourfold return was realised",
      "A 2026 deal announcement",
    ],
    figures: [
      {
        id: "mif-six-treatments",
        role: "outcome",
        statement: "Helped advance six treatments to clinical trials.",
        citationId: "mif-blog-2025-10-15",
        asOf: "2025-10-15",
      },
      {
        id: "mif-blog-23-20",
        role: "committed-amount",
        statement: "Invested $23 million in 20 companies.",
        citationId: "mif-blog-2025-10-15",
        asOf: "2025-10-15",
      },
      {
        id: "mif-blog-return",
        role: "structure",
        statement:
          "Generated a two-to-fourfold return on its initial investment in three of those companies. The page does not say the return was realised.",
        citationId: "mif-blog-2025-10-15",
        asOf: "2025-10-15",
      },
      {
        id: "mif-blog-six-years",
        role: "structure",
        statement:
          "The blog says these results are over the last six years. It does not say the fund was founded in a named year.",
        citationId: "mif-blog-2025-10-15",
        asOf: "2025-10-15",
      },
      {
        id: "mif-2025-window",
        role: "structure",
        statement:
          "The 2025 donor report titles an impact box “FROM 2019–2025” and prints about $23 million invested, 20 companies, and 6 treatments. The tilde is the report's, and this row is not merged with the blog's $23 million sentence.",
        citationId: "mif-donor-2025",
        asOf: "2025",
      },
      {
        id: "mif-2025-2-25",
        role: "committed-amount",
        statement:
          "The MIF invested $2.25 million in three companies. Two — Umoja Biopharma and Stylus Medicine — were new additions. The third company is not named.",
        citationId: "mif-donor-2025",
        asOf: "2025",
      },
      {
        id: "mif-2025-letter-two",
        role: "count",
        statement:
          "The CEO letter says the fund made strategic investments in two companies. That sentence does not state a dollar amount.",
        citationId: "mif-donor-2025",
        asOf: "2025",
      },
      {
        id: "mif-2024-6-05",
        role: "committed-amount",
        statement: "In 2024, the MIF invested $6.05 million in 8 companies.",
        citationId: "mif-donor-2024",
        asOf: "2024",
      },
      {
        id: "mif-2024-letter-five",
        role: "count",
        statement:
          "The 2024 letter says the fund invested in five early-stage companies. That sentence does not state a dollar amount.",
        citationId: "mif-donor-2024",
        asOf: "2024",
      },
      {
        id: "mif-nammi-commitment",
        role: "vehicle-amount",
        statement:
          "Nammi Therapeutics: a $1 million investment commitment by the Myeloma Investment Fund.",
        citationId: "mif-news-nammi-2024-08-06",
        asOf: "2024-08-06",
      },
      {
        id: "mif-nammi-round",
        role: "round-size",
        statement:
          "Nammi Therapeutics: a $30 million Series B financing round.",
        citationId: "mif-news-nammi-2024-08-06",
        asOf: "2024-08-06",
      },
      {
        id: "mif-subsidiary",
        role: "structure",
        statement:
          "The 6 August 2024 news item calls it the venture philanthropy subsidiary of the Multiple Myeloma Research Foundation. The pages read do not say wholly owned.",
        citationId: "mif-news-nammi-2024-08-06",
        asOf: "2024-08-06",
      },
      {
        id: "mif-active-cards",
        role: "count",
        statement:
          "17 company cards in the Active section, counted 8 December 2026. Three cards have no heading: Stylus Medicine, Telo Therapeutics, and Umoja. The page does not print 17. This count is not added to the exited names and is not treated as the blog's 20 companies.",
        citationId: "mif-portfolio",
        asOf: "2026-12-08",
      },
      {
        id: "mif-exited-names",
        role: "count",
        statement:
          "The Exited section names Cullinan MICA (exited 12 April 2024), NexImmune (IPO pricing 11 February 2021), and Tidal Therapeutics (acquired by Sanofi 9 April 2021). The page does not print a count of exits.",
        citationId: "mif-portfolio",
        asOf: "2026-12-08",
      },
    ],
  },
  {
    id: "bcrf-ventures",
    name: "BCRF Ventures",
    referenceCase: false,
    vehicleType: "Venture philanthropy fund",
    parentOrganization: "Breast Cancer Research Foundation",
    capitalSource:
      "An $11 million donation from philanthropists Karen and Rob Hale, described as paying for creation and early investments and as encouragement for others to donate.",
    recyclesReturns: {
      status: "stated",
      quote:
        "The goal for the venture philanthropy fund is to use the earnings from the successful companies it supports to bolster more companies.",
      citationId: "bcrf-ap-2026-10-06",
      asOf: "2026-09-22",
    },
    nonFinancialSupport: NOT_STATED,
    missionOutcome: NOT_STATED,
    selfReported: false,
    citationIds: ["bcrf-ap-2026-10-06"],
    silences: [
      "Programs advanced to clinical trials",
      "A completed reinvestment, as distinct from the stated goal",
    ],
    figures: [
      {
        id: "bcrf-target",
        role: "target-size",
        statement: "A $100 million initiative.",
        citationId: "bcrf-ap-2026-10-06",
        asOf: "2026-09-22",
      },
      {
        id: "bcrf-committed",
        role: "committed-amount",
        statement:
          "Launched with an $11 million donation from philanthropists Karen and Rob Hale to pay for its creation and early investments.",
        citationId: "bcrf-ap-2026-10-06",
        asOf: "2026-09-22",
      },
      {
        id: "bcrf-unveiled",
        role: "structure",
        statement:
          "Donna McKay, the foundation's president and CEO, unveiled the fund on 22 September 2026 at the Clinton Global Initiative. The Associated Press account is dated 6 October 2026.",
        citationId: "bcrf-ap-2026-10-06",
        asOf: "2026-09-22",
      },
    ],
  },
  {
    id: "milken-catalytic-fund",
    name: "Catalytic Philanthropic Fund",
    referenceCase: false,
    vehicleType: "Philanthropic fund",
    parentOrganization: "Milken Institute Women's Health Network",
    capitalSource: "Raised from philanthropic dollars.",
    recyclesReturns: { status: "not-stated" },
    nonFinancialSupport: NOT_STATED,
    missionOutcome: NOT_STATED,
    selfReported: true,
    citationIds: ["milken-whn-2026-09-29"],
    silences: [
      "Amount received",
      "Returns reinvested, as distinct from the word evergreen",
      "Programs advanced to clinical trials",
    ],
    figures: [
      {
        id: "milken-target",
        role: "target-size",
        statement:
          "The $50–100 million Catalytic Philanthropic Fund. The range is the stated size. It is not an amount received.",
        citationId: "milken-whn-2026-09-29",
        asOf: "2026-09-29",
      },
      {
        id: "milken-evergreen",
        role: "structure",
        statement:
          "It is an evergreen fund. The release says it will deploy flexible, low-cost capital to help growth- and later-stage companies bridge the gap to commercialization. Managed directly by the Milken Institute.",
        citationId: "milken-whn-2026-09-29",
        asOf: "2026-09-29",
      },
    ],
  },
  {
    id: "cif",
    name: "Catalytic Impact Foundation",
    referenceCase: false,
    vehicleType: "Impact investments and equity prizes",
    parentOrganization: "Catalytic Impact Foundation",
    capitalSource:
      "Philanthropic capital and donor support, as the foundation describes it.",
    recyclesReturns: {
      status: "stated",
      quote:
        "When investments generate returns, we reinvest them in future health innovation.",
      citationId: "cif-womens-health",
      asOf: "undated",
    },
    nonFinancialSupport:
      "Scientific, clinical, investment, operating, and patient perspectives, plus connections to expertise and a wider community.",
    missionOutcome: NOT_STATED,
    selfReported: true,
    citationIds: ["cif-womens-health"],
    silences: [
      "A date for the $1.85 million total",
      "Programs advanced to clinical trials",
    ],
    figures: [
      {
        id: "cif-1-85",
        role: "committed-amount",
        statement:
          "$1.85 million in impact investment funding for women's health companies. The page does not date this total.",
        citationId: "cif-womens-health",
        asOf: "undated",
      },
      {
        id: "cif-prize-100",
        role: "vehicle-amount",
        statement:
          "2026 Women's Health Innovation Prize: a $100,000 equity investment prize. The page names DeepEcho as the winner.",
        citationId: "cif-womens-health",
        asOf: "2026",
      },
      {
        id: "cif-prize-50",
        role: "vehicle-amount",
        statement:
          "2026 Women's Health Innovation Prize runner-up: a $50,000 equity investment prize. The page names Feminai.",
        citationId: "cif-womens-health",
        asOf: "2026",
      },
    ],
  },
];

/** True when a stated goal is copied into money received or invested. */
export function targetReusedAsCommitted(
  figures: readonly CatalyticFigure[],
): boolean {
  const targets = new Set(
    figures.filter((figure) => figure.role === "target-size").map((figure) =>
      figure.statement
    ),
  );
  return figures.some((figure) =>
    figure.role === "committed-amount" && targets.has(figure.statement)
  );
}

function filled(value: string, label: string): void {
  if (value.trim().length === 0) {
    throw new Error(`Catalytic catalog: ${label} is empty`);
  }
}

function assertCatalyticCatalog(): void {
  filled(CATALYTIC_CATALOG_LABEL, "label");
  filled(CATALYTIC_NON_ADVICE, "boundary");
  const citations = new Map(
    CATALYTIC_CITATIONS.map((citation) => [citation.id, citation]),
  );
  if (citations.size !== CATALYTIC_CITATIONS.length) {
    throw new Error("Catalytic catalog: duplicate citation id");
  }
  for (const citation of CATALYTIC_CITATIONS) {
    filled(citation.href, citation.id);
    filled(citation.supports, `${citation.id} supports`);
    filled(citation.reviewedAt, `${citation.id} reviewed`);
    if (!citation.href.startsWith("https://")) {
      throw new Error(`${citation.id} needs an https source`);
    }
  }
  for (const vehicle of CATALYTIC_VEHICLES) {
    filled(vehicle.vehicleType, `${vehicle.id} type`);
    filled(vehicle.parentOrganization, `${vehicle.id} parent`);
    filled(vehicle.capitalSource, `${vehicle.id} capital source`);
    filled(vehicle.nonFinancialSupport, `${vehicle.id} non-financial`);
    filled(vehicle.missionOutcome, `${vehicle.id} mission`);
    if (vehicle.citationIds.length === 0) {
      throw new Error(`${vehicle.id} has no citations`);
    }
    for (const citationId of vehicle.citationIds) {
      if (!citations.has(citationId)) {
        throw new Error(`${vehicle.id} cites unknown ${citationId}`);
      }
    }
    if (targetReusedAsCommitted(vehicle.figures)) {
      throw new Error(
        `${vehicle.id}: targetSize reused as committedAmount`,
      );
    }
    const vehicleAmounts = vehicle.figures.filter((figure) =>
      figure.role === "vehicle-amount"
    );
    const roundSizes = vehicle.figures.filter((figure) =>
      figure.role === "round-size"
    );
    for (const amount of vehicleAmounts) {
      for (const round of roundSizes) {
        if (amount.statement === round.statement) {
          throw new Error(
            `${vehicle.id}: vehicle amount merged with round size`,
          );
        }
      }
    }
    for (const figure of vehicle.figures) {
      filled(figure.statement, figure.id);
      filled(figure.asOf, `${figure.id} as-of`);
      if (!citations.has(figure.citationId)) {
        throw new Error(`${figure.id} has no citation`);
      }
      if (figure.statement === "0" || figure.statement === "$0") {
        throw new Error(`${figure.id} uses a zero placeholder`);
      }
    }
    if (vehicle.recyclesReturns.status === "stated") {
      filled(vehicle.recyclesReturns.quote, `${vehicle.id} recycle quote`);
      filled(vehicle.recyclesReturns.asOf, `${vehicle.id} recycle as-of`);
      if (!citations.has(vehicle.recyclesReturns.citationId)) {
        throw new Error(`${vehicle.id} recycle quote has no citation`);
      }
    }
  }
}

assertCatalyticCatalog();
