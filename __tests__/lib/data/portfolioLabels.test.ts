import { describe, expect, it } from "vitest";
import {
  foregroundPortfolio,
  fundPortfolio,
  verifiedCompanies,
} from "@/data/verifiedData";
import {
  INVESTOR_PORTFOLIOS,
  portfolioFitsForCompany,
} from "@/lib/data/portfolios";
import {
  RH_CAPITAL_PORTFOLIO,
  RH_CAPITAL_SOURCES,
} from "@/data/rhCapitalPortfolio";

const byKey = Object.fromEntries(
  INVESTOR_PORTFOLIOS.map((portfolio) => [portfolio.key, portfolio]),
);

describe("investor portfolio labels", () => {
  it("labels the foreground overlay as Foreground Capital, not RH Capital", () => {
    expect(byKey.foreground.key).toBe("foreground");
    expect(byKey.foreground.investorName).toBe("Foreground Capital");
    expect(byKey.foreground.shortName).toBe("Foreground");
    expect(byKey.foreground.investorName).not.toMatch(/RH/);
    expect(byKey.foreground.shortName).not.toMatch(/RH/);
    for (const portfolio of INVESTOR_PORTFOLIOS) {
      expect(portfolio.investorName).not.toMatch(/RH/);
      expect(portfolio.shortName).not.toMatch(/RH/);
    }
  });

  it("keeps both investor labels when a company is in two portfolios", () => {
    const overlap = [
      ...new Set(
        foregroundPortfolio.filter((name) => fundPortfolio.includes(name)),
      ),
    ].sort();
    expect(overlap).toEqual(["Neuspera", "YourChoice Therapeutics"]);

    for (const name of overlap) {
      const company = verifiedCompanies.find((item) => item.name === name);
      expect(company).toBeDefined();
      const fits = portfolioFitsForCompany(company, verifiedCompanies);
      const portfolioLabels = fits
        .filter((fit) => fit.tone === "portfolio")
        .map((fit) => fit.investorName);
      expect(portfolioLabels).toContain(byKey.foreground.investorName);
      expect(portfolioLabels).toContain(byKey.fund.investorName);
      expect(new Set(portfolioLabels).size).toBe(portfolioLabels.length);
      expect(fits).toHaveLength(INVESTOR_PORTFOLIOS.length);
    }
  });

  it("keeps Portfolia labeled by name", () => {
    expect(byKey.fund.investorName).toBe("Portfolia");
    expect(byKey.fund.shortName).toBe("Portfolia");
  });

  it("gives every overlay a unique two-letter mobile chip", () => {
    const chips = INVESTOR_PORTFOLIOS.map((portfolio) =>
      portfolio.shortName.slice(0, 2)
    );
    expect(new Set(chips).size).toBe(chips.length);
  });

  it("preserves the original RH Capital source citations", () => {
    expect(RH_CAPITAL_SOURCES[0].url).toBe("https://rhcapital.vc/portfolio/");
    for (const company of RH_CAPITAL_PORTFOLIO) {
      expect(company.sources).toContain(
        "RH Capital portfolio — rhcapital.vc/portfolio/",
      );
    }
  });
});
