import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RhCapitalPortfolioContext from "@/components/RhCapitalPortfolioContext";
import {
  computeRhCapitalPortfolioSummary,
  RH_CAPITAL_MANAGER_NOTE,
} from "@/data/rhCapitalPortfolio";
import { investorPortfolio } from "@/lib/data/portfolios";
import { TooltipProvider } from "@/components/ui/Tooltip";

describe("RhCapitalPortfolioContext", () => {
  it("renders the manager label beside the fund-vehicle note", () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <RhCapitalPortfolioContext />
      </TooltipProvider>,
    );
    const label = investorPortfolio("foreground").investorName;
    const summary = computeRhCapitalPortfolioSummary();
    const labelAt = html.indexOf(label);
    const noteAt = html.indexOf(RH_CAPITAL_MANAGER_NOTE);

    expect(label).toBe("Foreground Capital");
    expect(labelAt).toBeGreaterThanOrEqual(0);
    expect(noteAt).toBeGreaterThan(labelAt);
    expect(noteAt - labelAt).toBeLessThan(400);
    expect(html).toContain(`${label} portfolio (RH Capital Funds`);
    expect(html).toContain("Portfolio companies");
    expect(html).toContain(String(summary.companyCount));
    expect(html).toContain(String(summary.citedFundingTotalM));
  });
});
