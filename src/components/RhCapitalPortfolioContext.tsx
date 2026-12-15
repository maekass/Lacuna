"use client";
import ExternalLink from "@/components/ui/ExternalLink";

import { ModelProvenanceHint } from "@/components/ui/ModelProvenanceHint";
import {
  computeRhCapitalPortfolioSummary,
  RH_CAPITAL_MANAGER_NOTE,
  RH_CAPITAL_MODEL,
  RH_CAPITAL_PORTFOLIO,
  RH_CAPITAL_SOURCES,
} from "@/data/rhCapitalPortfolio";
import { investorPortfolio } from "@/lib/data/portfolios";
import { BASIS_NOT_RECORDED, withBasisLabel } from "@/lib/data/valueBasisLabel";

const foregroundInvestor = investorPortfolio("foreground");

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-border bg-lacuna-pink/10 p-3">
      <p className="text-xl font-bold text-lacuna-plum">{value}</p>
      <p className="mt-1 text-xs text-lacuna-blue">{label}</p>
    </div>
  );
}

function formatFunding(m: number | null): string {
  if (m == null) return "—";
  const formatted = m >= 1000 ? `$${(m / 1000).toFixed(1)}B` : `$${m}M`;
  return withBasisLabel(formatted, BASIS_NOT_RECORDED);
}

export default function RhCapitalPortfolioContext() {
  const summary = computeRhCapitalPortfolioSummary();

  return (
    <div className="rounded-xl border border-lacuna-pink/30 bg-white p-5">
      <ModelProvenanceHint model={RH_CAPITAL_MODEL}>
        <div className="mb-4 max-w-3xl cursor-help">
          <h3 className="text-sm font-semibold text-lacuna-plum">
            {foregroundInvestor.investorName}{" "}
            portfolio (RH Capital Funds I & II)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/80">
            {RH_CAPITAL_MANAGER_NOTE}{" "}
            Metrics below are from press releases and trade press — not Lacuna
            verified M&A deals unless noted as an exit. Toggle the{" "}
            {foregroundInvestor.shortName}{" "}
            overlay on the network graph to highlight these companies.
          </p>
        </div>
      </ModelProvenanceHint>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatBox
          value={String(summary.companyCount)}
          label="Portfolio companies"
        />
        <StatBox
          value={String(summary.withCitedFunding)}
          label="With a cited funding total"
        />
        <StatBox
          value={formatFunding(summary.citedFundingTotalM)}
          label="Sum of company lifetime funding, all investors"
        />
        <StatBox
          value={String(summary.exitCount)}
          label="Documented exits (undisclosed terms)"
        />
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs text-lacuna-blue">
          <thead>
            <tr className="border-b border-border text-lacuna-text-secondary">
              <th className="py-2 pr-3 font-medium">Company</th>
              <th className="py-2 pr-3 font-medium">Focus</th>
              <th className="py-2 pr-3 font-medium">
                Company lifetime funding
              </th>
              <th className="py-2 font-medium">Exit / valuation</th>
            </tr>
          </thead>
          <tbody>
            {RH_CAPITAL_PORTFOLIO.map((company) => (
              <tr
                key={company.id}
                className="border-b border-lacuna-lavender/15"
              >
                <td className="py-2 pr-3">
                  <ExternalLink
                    href={company.website}
                    className="font-medium text-lacuna-plum hover:underline"
                  >
                    {company.name}
                  </ExternalLink>
                </td>
                <td className="py-2 pr-3">{company.focusArea}</td>
                <td className="py-2 pr-3">
                  {company.totalFundingM == null ? "—" : (
                    <span>
                      {formatFunding(company.totalFundingM)}
                      <span className="mt-0.5 block text-[10px] text-lacuna-text-muted">
                        {company.sources[0] ?? company.primarySourceUrl}
                      </span>
                    </span>
                  )}
                </td>
                <td className="py-2">
                  {company.exit != null
                    ? (
                      <span>
                        {company.exit.acquirer}
                        {company.exit.dealValueM != null
                          ? ` · ${
                            withBasisLabel(
                              `$${company.exit.dealValueM}M`,
                              BASIS_NOT_RECORDED,
                            )
                          }`
                          : " · terms undisclosed"}
                      </span>
                    )
                    : company.lastKnownValuationM != null
                    ? (
                      <span>
                        Valued ${company.lastKnownValuationM}M ·{" "}
                        {BASIS_NOT_RECORDED} (
                        {company.valuationSource})
                      </span>
                    )
                    : (
                      "—"
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-4 space-y-1 text-xs text-lacuna-blue/70">
        {RH_CAPITAL_SOURCES.map((source) => (
          <li key={source.label}>
            <ExternalLink
              href={source.url}
              className="hover:underline"
            >
              {source.label}
            </ExternalLink>
            {" — "}
            {source.reference}
          </li>
        ))}
      </ul>
    </div>
  );
}
