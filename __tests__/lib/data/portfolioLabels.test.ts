import { describe, expect, it } from "vitest";
import { INVESTOR_PORTFOLIOS } from "@/lib/data/portfolios";
import {
  RH_CAPITAL_PORTFOLIO,
  RH_CAPITAL_SOURCES,
} from "@/data/rhCapitalPortfolio";

const byKey = Object.fromEntries(
  INVESTOR_PORTFOLIOS.map((portfolio) => [portfolio.key, portfolio]),
);

describe("investor portfolio labels", () => {
  it("labels the foreground overlay as Foreground Capital, not RH Capital", () => {
    expect(byKey.foreground.investorName).toBe("Foreground Capital");
    expect(byKey.foreground.shortName).toBe("Foreground");
    expect(byKey.foreground.investorName).not.toMatch(/RH Capital/);
    expect(byKey.foreground.shortName).not.toMatch(/RH Capital/);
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
