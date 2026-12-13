"use client";

import type { ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import {
  AcquirerPredictionDashboard,
  DataExport,
  DeveloperTools,
  ReimbursementEvidencePanel,
  SystemHealthDashboard,
} from "@/app/lazyDashboard";
import {
  IntelligenceViewFallback,
  IntelligenceViewState,
  IntelligenceViewToggle,
} from "@/components/watchlist/IntelligenceViewSwitch";
import PrecisionWatchlist, {
  PrecisionWatchlistFallback,
} from "@/components/watchlist/PrecisionWatchlist";
import MotionSection from "@/components/ui/MotionSection";
import SectionHeader from "@/components/ui/SectionHeader";
import { sectionsForPath } from "@/lib/navigation/workspaces";

const SECTION = "mb-16 scroll-mt-20 sm:scroll-mt-28";

interface IntelligencePageProps {
  /** Server-rendered pipeline panel driven by committed artifacts. */
  pipelinePanel: ReactNode;
  /** Server-rendered catalyst CSV table — no client dataset import. */
  catalystWatchlist?: ReactNode;
  /** Exact acquirer names from the verified file. Used only for Deals links. */
  v11AcquirerNames: readonly string[];
  /** Finished banner. Built outside JSX so the deal count is not a new display site. */
  watchlistProvenance: string;
}

export default function IntelligencePage(
  {
    pipelinePanel,
    catalystWatchlist,
    v11AcquirerNames,
    watchlistProvenance,
  }: IntelligencePageProps,
) {
  const subTabs = sectionsForPath("/intelligence");
  return (
    <div>
      <header className="mb-10">
        <h1 className="lacuna-gradient-text text-3xl font-bold">
          Intelligence workspace
        </h1>
        <p className="mt-2 max-w-2xl text-lacuna-blue">
          Reimbursement questions, historical acquirer-profile overlap, export
          tools, and an isolated precision watchlist. Verified transactions are
          listed in{" "}
          <Link href="/deals" className="font-medium underline">Deals</Link>.
          The watchlist is not part of that file. Overlap indexes are
          descriptive heuristics — they do not feed deal economics, valuation
          peers, or dual-source badges.
        </p>
      </header>

      <IntelligenceViewState>
        {(view) => (
          <>
            <Suspense fallback={<IntelligenceViewFallback />}>
              <IntelligenceViewToggle />
            </Suspense>
            <div hidden={view === "watchlist"}>
              <nav
                aria-label="Intelligence sections"
                className="mb-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3"
              >
                {subTabs.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="bg-background px-4 py-3 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    {section.label}
                  </a>
                ))}
              </nav>

              <MotionSection id="system-health" immediate className={SECTION}>
                <SectionHeader
                  title="System Health & Monitoring"
                  description="Live API checks plus the measurement-layer census: quality grades, withheld metrics, vintage gaps, and display provenance."
                />
                <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-2">
                  <div className="bg-background">
                    <SystemHealthDashboard flush />
                  </div>
                  <div className="bg-background">{pipelinePanel}</div>
                </div>
              </MotionSection>

              <MotionSection
                id="reimbursement-intelligence"
                delay={0.05}
                className={SECTION}
              >
                <SectionHeader
                  title="Reimbursement questions"
                  description="The SA051 card is an investigation target, not a payment conclusion. Sector deal lists live in Deals."
                />
                <div className="space-y-6">
                  <ReimbursementEvidencePanel />
                  <p className="text-sm text-lacuna-blue">
                    <Link
                      href="/deals#verified-transactions"
                      className="font-medium text-lacuna-plum underline"
                    >
                      Verified transactions
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/deals#sector-deals"
                      className="font-medium text-lacuna-plum underline"
                    >
                      deals by sector
                    </Link>{" "}
                    are in the Deals workspace.
                  </p>
                </div>
              </MotionSection>

              {catalystWatchlist
                ? (
                  <MotionSection id="catalyst-watchlist" className={SECTION}>
                    <SectionHeader
                      title="Catalyst watchlist"
                      description="Weekly biopharma calendar joined to Lacuna's verified acquirer and company ids. Dates are scheduled PDUFA/readout marks with an actual date when the decision already happened."
                    />
                    {catalystWatchlist}
                  </MotionSection>
                )
                : null}

              <MotionSection
                id="acquirer-prediction"
                delay={0.05}
                className={SECTION}
              >
                <SectionHeader
                  title="Acquirer-profile overlap"
                  description="Historical acquirer-profile overlap beside a company. The index is not an acquisition prediction, and same-sector transactions are listed in Deals."
                />
                <AcquirerPredictionDashboard />
              </MotionSection>

              <MotionSection id="export" delay={0.1} className={SECTION}>
                <SectionHeader
                  title="Export & share"
                  description="Download the verified dataset in JSON, CSV, or Parquet."
                />
                <DataExport />
              </MotionSection>

              <MotionSection
                id="developer-tools"
                delay={0.15}
                className={SECTION}
              >
                <SectionHeader
                  title="Developer Tools"
                  description="API documentation, SDK references, code examples, and integration guides for engineers building on the Lacuna platform."
                />
                <DeveloperTools />
              </MotionSection>
            </div>
            <div hidden={view !== "watchlist"} id="precision-watchlist">
              <Suspense
                fallback={
                  <PrecisionWatchlistFallback
                    provenance={watchlistProvenance}
                  />
                }
              >
                <PrecisionWatchlist
                  v11AcquirerNames={v11AcquirerNames}
                  provenance={watchlistProvenance}
                />
              </Suspense>
            </div>
          </>
        )}
      </IntelligenceViewState>
    </div>
  );
}
