import {
  amboyPortfolio,
  foregroundPortfolio,
  fundPortfolio,
} from "@/data/verifiedData";

export type PortfolioKey = "foreground" | "amboy" | "fund";

export interface InvestorPortfolio {
  readonly key: PortfolioKey;
  readonly investorName: string;
  readonly shortName: string;
  readonly companies: readonly string[];
}

export type PortfolioFitTone = "portfolio" | "sector" | "none";

export interface PortfolioFit {
  readonly investorName: string;
  readonly label: string;
  readonly tone: PortfolioFitTone;
}

interface PortfolioCompanyRef {
  readonly name: string;
  readonly sector: string;
}

/** Investor portfolios tracked against the verified dataset, in display order. */
export const INVESTOR_PORTFOLIOS: readonly InvestorPortfolio[] = [
  {
    key: "foreground",
    investorName: "Foreground Capital",
    shortName: "Foreground",
    companies: foregroundPortfolio,
  },
  {
    key: "amboy",
    investorName: "Amboy Street Ventures",
    shortName: "Amboy Street",
    companies: amboyPortfolio,
  },
  {
    key: "fund",
    investorName: "Portfolia",
    shortName: "Portfolia",
    companies: fundPortfolio,
  },
];

/**
 * Display record for one tracked investor.
 * The `foreground` entry is the only place the manager label is defined.
 */
export function investorPortfolio(key: PortfolioKey): InvestorPortfolio {
  const portfolio = INVESTOR_PORTFOLIOS.find((item) => item.key === key);
  if (!portfolio) {
    throw new Error(`Unknown portfolio key: ${key}`);
  }
  return portfolio;
}

/**
 * One fit row per tracked investor.
 * A company listed by two investors keeps both rows.
 */
export function portfolioFitsForCompany(
  company: PortfolioCompanyRef | undefined,
  companies: readonly PortfolioCompanyRef[],
): readonly PortfolioFit[] {
  return INVESTOR_PORTFOLIOS.map((portfolio) => {
    const nameSet = new Set<string>(portfolio.companies);

    if (company && nameSet.has(company.name)) {
      return {
        investorName: portfolio.investorName,
        label: `${portfolio.shortName} portfolio company`,
        tone: "portfolio" as const,
      };
    }

    const sectorSet = new Set(
      companies
        .filter((item) => nameSet.has(item.name))
        .map((item) => item.sector),
    );
    if (company && sectorSet.has(company.sector)) {
      return {
        investorName: portfolio.investorName,
        label: `Sector overlap with ${portfolio.shortName}`,
        tone: "sector" as const,
      };
    }

    return {
      investorName: portfolio.investorName,
      label: `No overlap with ${portfolio.shortName}`,
      tone: "none" as const,
    };
  });
}
