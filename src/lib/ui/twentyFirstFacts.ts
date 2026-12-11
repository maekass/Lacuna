import { formatDealDate } from "@/lib/deals/formatDealDate";

export interface TwentyFirstCompany {
  id: string;
  name: string;
  sector: string;
  hq?: string;
}

export interface TwentyFirstAcquirer {
  id: string;
  name: string;
}

export interface TwentyFirstAcquisition {
  id: string;
  targetId: string;
  targetName: string;
  acquirerId: string;
  acquirerName: string;
  announcedDate: string;
  closedDate?: string;
  dealValue?: number;
  dealType: string;
}

export interface TwentyFirstProvenance {
  lastUpdated: string;
  datasetVersion?: string;
  datasetHash?: string;
  purpose: string;
  disclaimer: string;
  notes: readonly string[];
  sources: readonly string[];
}

export interface TwentyFirstInput {
  companies: readonly TwentyFirstCompany[];
  acquirers: readonly TwentyFirstAcquirer[];
  acquisitions: readonly TwentyFirstAcquisition[];
  provenance: TwentyFirstProvenance;
  /** Workspace name for the company and deal population. */
  populationLabel: string;
}

export interface CountRow {
  key: string;
  label: string;
  count: number;
}

export interface TwentyFirstDealRow {
  id: string;
  href: string;
  title: string;
  announcedDate: string;
  announcedLabel: string;
  year: string;
  acquirerId: string;
  acquirerName: string;
  targetName: string;
  sector: string;
  status: string;
}

export interface TwentyFirstFacts {
  populationLabel: string;
  companyCount: number;
  /** Acquirers stay on the curated file. Workspace scope does not filter them. */
  acquirerFileCount: number;
  dealCount: number;
  numericAmountCount: number;
  missingAmountCount: number;
  /** Null when the workspace has no deals. */
  numericAmountRate: number | null;
  numericAmountRateLabel: string;
  lastUpdated: string;
  datasetVersion: string;
  datasetHash: string;
  purpose: string;
  disclaimer: string;
  notes: readonly string[];
  datasetSources: readonly string[];
  yearRows: readonly CountRow[];
  sectorRows: readonly CountRow[];
  acquirerRows: readonly CountRow[];
  hqRows: readonly CountRow[];
  deals: readonly TwentyFirstDealRow[];
}

export const WORKSPACE_ROUTES: readonly { href: string; label: string }[] = [
  { href: "/", label: "Hub" },
  { href: "/deals", label: "Deals" },
  { href: "/intelligence", label: "Intelligence" },
  { href: "/methods", label: "Methods" },
  { href: "/methods/evals", label: "Evals" },
  { href: "/research", label: "Research" },
  { href: "/research/evidence", label: "Evidence" },
  { href: "/consumer", label: "Consumer health" },
  { href: "/payer-ops", label: "Payer ops" },
  { href: "/payer-ops/coding-review", label: "Coding review" },
];

function countRows(
  pairs: readonly { key: string; label: string }[],
): CountRow[] {
  const counts = new Map<string, CountRow>();
  for (const pair of pairs) {
    const current = counts.get(pair.key);
    if (current) current.count += 1;
    else counts.set(pair.key, { ...pair, count: 1 });
  }
  return [...counts.values()].sort((a, b) =>
    b.count - a.count || a.label.localeCompare(b.label)
  );
}

function recordedOrNot(value: string | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "Not recorded";
}

/** Counts and rows for the 21st-pattern record tools. No sample series. */
export function buildTwentyFirstFacts(
  input: TwentyFirstInput,
): TwentyFirstFacts {
  const sectorByCompany = new Map(
    input.companies.map((company) => [company.id, company.sector]),
  );
  const numericAmountCount =
    input.acquisitions.filter((deal) => typeof deal.dealValue === "number")
      .length;
  const dealCount = input.acquisitions.length;
  const numericAmountRate = dealCount > 0
    ? numericAmountCount / dealCount
    : null;

  const deals = input.acquisitions.map((deal) => {
    const year = deal.announcedDate.slice(0, 4);
    return {
      id: deal.id,
      href: `/deals/${deal.id}`,
      title: `${deal.targetName} — ${deal.acquirerName}`,
      announcedDate: deal.announcedDate,
      announcedLabel: formatDealDate(deal.announcedDate),
      year,
      acquirerId: deal.acquirerId,
      acquirerName: deal.acquirerName,
      targetName: deal.targetName,
      sector: sectorByCompany.get(deal.targetId) ?? "Not recorded",
      status: deal.closedDate
        ? `Closed ${formatDealDate(deal.closedDate)}`
        : "Close date is not recorded.",
    };
  }).sort((a, b) =>
    b.announcedDate.localeCompare(a.announcedDate) || a.id.localeCompare(b.id)
  );

  return {
    populationLabel: input.populationLabel,
    companyCount: input.companies.length,
    acquirerFileCount: input.acquirers.length,
    dealCount,
    numericAmountCount,
    missingAmountCount: dealCount - numericAmountCount,
    numericAmountRate,
    numericAmountRateLabel: numericAmountRate === null
      ? "Not computed"
      : `${(numericAmountRate * 100).toFixed(1)}%`,
    lastUpdated: input.provenance.lastUpdated,
    datasetVersion: recordedOrNot(input.provenance.datasetVersion),
    datasetHash: recordedOrNot(input.provenance.datasetHash),
    purpose: input.provenance.purpose,
    disclaimer: input.provenance.disclaimer,
    notes: input.provenance.notes,
    datasetSources: input.provenance.sources,
    yearRows: countRows(deals.map((deal) => ({
      key: deal.year,
      label: deal.year,
    }))),
    sectorRows: countRows(input.companies.map((company) => ({
      key: company.sector,
      label: company.sector,
    }))),
    acquirerRows: countRows(deals.map((deal) => {
      const recorded = input.acquirers.find((acquirer) =>
        acquirer.id === deal.acquirerId
      );
      return {
        key: deal.acquirerId,
        label: recorded?.name ?? deal.acquirerName,
      };
    })),
    hqRows: countRows(
      input.companies.flatMap((company) =>
        company.hq?.trim()
          ? [{ key: company.hq.trim(), label: company.hq.trim() }]
          : []
      ),
    ),
    deals,
  };
}
