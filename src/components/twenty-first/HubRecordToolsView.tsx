import Link from "next/link";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";
import {
  type TwentyFirstFacts,
  WORKSPACE_ROUTES,
} from "@/lib/ui/twentyFirstFacts";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold text-foreground">{value}</p>
    </div>
  );
}

/** Hub record tools. Every figure comes from `facts`. */
export function HubRecordToolsView({ facts }: { facts: TwentyFirstFacts }) {
  const years = [...facts.yearRows].sort((a, b) =>
    a.label.localeCompare(b.label)
  );
  const maxYear = Math.max(1, ...years.map((row) => row.count));
  const rate = facts.numericAmountRate;
  return (
    <section
      className={`${panelClass} mb-12 space-y-4`}
      aria-label="Workspace record"
    >
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          Workspace record
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {`${facts.populationLabel}. Company and deal counts are this workspace. Acquirers stay on the curated file.`}
        </p>
      </div>
      <Tf id="kpi-tile" label="KPI Tile">
        <Stat label="Verified deals" value={String(facts.dealCount)} />
      </Tf>
      <Tf
        id="numbers-stats-grid"
        label="Numbers Stats Grid"
        className="grid gap-3 sm:grid-cols-3"
      >
        <Stat label="Companies" value={String(facts.companyCount)} />
        <Stat label="Deals" value={String(facts.dealCount)} />
        <Stat
          label="Curated-file acquirers"
          value={String(facts.acquirerFileCount)}
        />
      </Tf>
      <Tf
        id="stats-band"
        label="Stats Band"
        className="flex flex-wrap gap-4 border-y border-border py-3"
      >
        <Stat
          label="Numeric amounts"
          value={String(facts.numericAmountCount)}
        />
        <Stat
          label="No numeric amount"
          value={String(facts.missingAmountCount)}
        />
        <Stat
          label="Share with a numeric amount"
          value={facts.numericAmountRateLabel}
        />
      </Tf>
      <Tf
        id="vertical-stat-separator"
        label="Vertical Stat Separator"
        className="flex flex-wrap items-stretch gap-4"
      >
        <Stat label="Updated" value={facts.lastUpdated} />
        <span className="w-px bg-border" aria-hidden="true" />
        <Stat label="Dataset version" value={facts.datasetVersion} />
      </Tf>
      <Tf id="activity-stats-card" label="Activity Stats Card">
        <p className="text-sm text-muted-foreground">
          {`${facts.dealCount} verified deals in ${facts.populationLabel}, announced across ${facts.yearRows.length} years.`}
        </p>
      </Tf>
      <Tf id="partition-bar" label="Partition Bar">
        {facts.dealCount === 0
          ? (
            <p className="text-sm text-muted-foreground">
              No deals in this workspace.
            </p>
          )
          : (
            <div
              className="flex h-3 overflow-hidden rounded-full bg-muted"
              aria-hidden="true"
            >
              <span
                className="bg-primary"
                style={{
                  width: `${
                    (facts.numericAmountCount / facts.dealCount) * 100
                  }%`,
                }}
              />
            </div>
          )}
        <p className="mt-1 text-xs text-muted-foreground">
          {`${facts.numericAmountCount} with a numeric amount · ${facts.missingAmountCount} without`}
        </p>
      </Tf>
      <Tf id="stats-section-with-text" label="Stats Section with Text">
        <p className="text-sm text-muted-foreground">{facts.purpose}</p>
      </Tf>
      <Tf
        id="business-metrics-bar"
        label="Business Metrics Bar"
        className="flex flex-wrap gap-6"
      >
        <Stat label="Companies" value={String(facts.companyCount)} />
        <Stat label="Deals" value={String(facts.dealCount)} />
        <Stat
          label="Sources on the file"
          value={String(facts.datasetSources.length)}
        />
      </Tf>
      <Tf id="counting-number" label="Counting Number">
        <p className="text-3xl font-semibold">
          {facts.companyCount.toLocaleString("en-US")}
        </p>
        <p className="text-xs text-muted-foreground">
          Companies in this workspace
        </p>
      </Tf>
      <Tf
        id="radial-progress"
        label="Radial Progress"
        className="flex items-center gap-3"
      >
        <span
          className="inline-block size-14 rounded-full"
          style={rate === null ? { background: "var(--muted)" } : {
            background:
              `conic-gradient(var(--primary) ${rate}turn, var(--muted) 0)`,
          }}
          aria-hidden="true"
        />
        <Stat
          label="Numeric amount share"
          value={facts.numericAmountRateLabel}
        />
      </Tf>
      <Tf
        id="breakdown-stat-card"
        label="Breakdown Stat Card"
        className="grid grid-cols-2 gap-3"
      >
        <Stat label="Numeric amount" value={String(facts.numericAmountCount)} />
        <Stat
          label="No numeric amount"
          value={String(facts.missingAmountCount)}
        />
      </Tf>
      <Tf
        id="stat-cards-skeleton"
        label="Stat Cards Skeleton"
        className="grid gap-2 sm:grid-cols-4"
      >
        {["Companies", "Deals", "Numeric amounts", "Acquirers"].map((
          label,
          index,
        ) => (
          <div key={label} className="rounded-lg bg-muted/60 p-2">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="font-semibold">
              {[
                facts.companyCount,
                facts.dealCount,
                facts.numericAmountCount,
                facts.acquirerFileCount,
              ][index]}
            </p>
          </div>
        ))}
      </Tf>
      <Tf id="sparkline" label="Sparkline">
        {facts.yearRows.length === 0
          ? <p className="text-sm text-muted-foreground">No dated deals.</p>
          : (
            <div
              className="flex h-12 items-end gap-1"
              aria-label="Deals by announcement year"
            >
              {years.map((row) => (
                <span
                  key={row.key}
                  title={`${row.label}: ${row.count}`}
                  className="w-2 rounded-sm bg-primary"
                  style={{
                    height: `${Math.max(8, (row.count / maxYear) * 100)}%`,
                  }}
                />
              ))}
            </div>
          )}
      </Tf>
      <Tf id="dot-tiles" label="Dot Tiles" className="flex flex-wrap gap-2">
        {facts.yearRows.length === 0
          ? (
            <p className="text-sm text-muted-foreground">
              No announcement years.
            </p>
          )
          : years.map((row) => (
            <span
              key={row.key}
              className="rounded-full border border-border px-2 py-1 text-xs"
            >
              {`${row.label} · ${row.count}`}
            </span>
          ))}
      </Tf>
      <Tf id="nav-list-card" label="Nav List Card">
        <ul className="flex flex-wrap gap-2 text-sm">
          {WORKSPACE_ROUTES.map((route) => (
            <li key={route.href}>
              <Link
                className="text-primary underline underline-offset-2"
                href={route.href}
              >
                {route.label}
              </Link>
            </li>
          ))}
        </ul>
      </Tf>
      <Tf id="footer-section" label="Footer Section">
        <p className="text-xs text-muted-foreground">{facts.disclaimer}</p>
      </Tf>
      <PatternSources surface="hub" />
    </section>
  );
}
