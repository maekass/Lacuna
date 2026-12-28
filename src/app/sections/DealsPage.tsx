"use client";

import { type ReactNode, Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  CompanySimilarity,
  CompetitiveAnalysisDashboard,
  DealFlowChart,
  ExitPredictor,
  ForceNetwork,
  NetworkAnalysisHonest,
  QuantValuationPanel,
  SurvivalCurve,
  ValuationMatrix,
  WhiteSpaceAnalysis,
} from "@/app/lazyDashboard";
import DealSectorSection from "@/app/sections/DealSectorSection";
import DataCoverageCard from "@/components/DataCoverageCard";
import DataQualityVisibility from "@/components/DataQualityVisibility";
import DatasetScopeBanner from "@/components/DatasetScopeBanner";
import DealEmpowermentContext from "@/components/DealEmpowermentContext";
import ReviewConsole from "@/components/ReviewConsole";
import MotionSection from "@/components/ui/MotionSection";
import SectionHeader from "@/components/ui/SectionHeader";
import BiotheranosticsDossierLink from "@/components/BiotheranosticsDossierLink";
import { COMPANY_YEAR_PANEL_LIMIT } from "@/lib/data/foundingYearPolicy";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import { useDashboardData } from "@/lib/data/useDashboardData";
import { empowermentContextForDeal } from "@/lib/deals/empowermentContextForDeal";
import { getFeaturedDeal } from "@/lib/deals/getFeaturedDeal";

const SECTION = "mb-16 scroll-mt-20 sm:scroll-mt-28";

function DealsNetworkWithHighlight({
  nodes,
  links,
}: {
  nodes: ReturnType<typeof useDashboardData>["networkNodes"];
  links: ReturnType<typeof useDashboardData>["networkLinks"];
}) {
  const searchParams = useSearchParams();
  const highlightNodeId = searchParams.get("highlight") ?? undefined;
  return (
    <ForceNetwork
      nodes={nodes}
      links={links}
      highlightPortfolios={true}
      highlightNodeId={highlightNodeId}
    />
  );
}

export default function DealsPage({
  dealDirectory,
  citationCoverage,
  coverageGaps,
  postCloseLedger,
}: {
  dealDirectory?: ReactNode;
  citationCoverage?: ReactNode;
  coverageGaps?: ReactNode;
  postCloseLedger?: ReactNode;
}) {
  const { networkNodes, networkLinks, dealsByYear } = useDashboardData();
  const {
    verifiedCompanies,
    verifiedAcquirers,
    verifiedAcquisitions,
    dataProvenance,
  } = useVerifiedDataset();

  const featuredEmpowerment = useMemo(() => {
    const dataset = {
      companies: verifiedCompanies,
      acquirers: verifiedAcquirers,
      acquisitions: verifiedAcquisitions,
      provenance: dataProvenance,
    };
    const deal = getFeaturedDeal(dataset);
    if (!deal) return null;
    return empowermentContextForDeal(deal, dataset);
  }, [
    verifiedCompanies,
    verifiedAcquirers,
    verifiedAcquisitions,
    dataProvenance,
  ]);

  return (
    <div>
      <header className="mb-10">
        <h1 className="lacuna-gradient-text text-3xl font-bold">
          Deals workspace
        </h1>
        <p className="mt-2 max-w-2xl text-lacuna-blue">
          Medicine and biotech M&A — therapeutics, diagnostics, medtech, and
          clinical women&apos;s health. Descriptive analytics from public
          sources only.
        </p>
      </header>

      <div className="mb-8 overflow-hidden rounded-xl border border-border bg-background">
        <DatasetScopeBanner
          embedded
          scope="med_biotech"
          companyCount={verifiedCompanies.length}
          dealCount={verifiedAcquisitions.length}
        />
        <div className="border-t border-border">
          <BiotheranosticsDossierLink embedded />
        </div>
      </div>

      {dealDirectory}

      <MotionSection id="data-coverage" immediate className={SECTION}>
        <DataCoverageCard />
        <div className="mt-4">
          <DataQualityVisibility compact />
        </div>
        {citationCoverage}
        {featuredEmpowerment
          ? (
            <div className="mt-4">
              <SectionHeader
                title="Featured deal — empowerment context"
                description="HLTH/Outcomes4Me 2022 cited survey items mapped to the featured deal by analyst curation — not live outcomes or keyword affinity."
              />
              <DealEmpowermentContext context={featuredEmpowerment} />
            </div>
          )
          : null}
      </MotionSection>

      <MotionSection id="review" delay={0.03} className={SECTION}>
        {/* Back-compat anchor for older links */}
        <span id="data-pipelines" />
        <SectionHeader
          title="Review console"
          description="Staging candidates (SEC + manual import) live in Postgres until promoted into the verified dataset. Use this console to review, attest, preview, and promote."
        />
        <div className="mt-4">
          <ReviewConsole />
        </div>
      </MotionSection>

      {coverageGaps
        ? (
          <MotionSection id="coverage-gaps" delay={0.04} className={SECTION}>
            <SectionHeader
              title="Daily coverage gaps"
              description="Where the verified file falls short of three public reference frames, and the announcements waiting for a human reviewer."
            />
            {coverageGaps}
          </MotionSection>
        )
        : null}

      <MotionSection id="network" delay={0.05} className={SECTION}>
        <SectionHeader
          title="Who's Connected to Whom"
          description="Explore the relationships between acquirers and the women's health companies they've welcomed into their portfolios."
        />
        <Suspense
          fallback={
            <ForceNetwork
              nodes={networkNodes}
              links={networkLinks}
              highlightPortfolios={true}
            />
          }
        >
          <DealsNetworkWithHighlight
            nodes={networkNodes}
            links={networkLinks}
          />
        </Suspense>
      </MotionSection>

      <MotionSection id="analytics" delay={0.1} className={SECTION}>
        <SectionHeader
          title="Deal Flow"
          description="Announced women's health M&A deals by year from verified public sources."
        />
        <DealFlowChart data={dealsByYear} />
      </MotionSection>

      <DealSectorSection />

      <MotionSection id="matrix" delay={0.15} className={SECTION}>
        <ValuationMatrix />
      </MotionSection>

      {postCloseLedger
        ? (
          <MotionSection id="post-close-ledger" className={SECTION}>
            <span id="validation-tracker" />
            <SectionHeader
              title="Post-close ledger"
              description="Sourced events after close: integration, product continuity, and later financing. Each event links to its public source."
            />
            {postCloseLedger}
          </MotionSection>
        )
        : null}

      <details className="mb-16 overflow-hidden rounded-xl border border-lacuna-border bg-white/80">
        <summary className="cursor-pointer list-none px-5 py-4 text-sm font-semibold text-lacuna-plum sm:px-6 sm:py-5">
          <span className="inline-flex items-center gap-2">
            Advanced deal analysis
            <span className="text-xs font-normal text-lacuna-text-muted">
              comparables, network diagnostics, acquirer patterns, and
              historical context
            </span>
          </span>
        </summary>
        <div className="border-t border-lacuna-border px-4 py-6 sm:px-6">
          <MotionSection id="quant-valuation" className={SECTION}>
            <SectionHeader
              title="Comparable context & historical acquisition-pattern similarity"
              description="Deterministic context engine. Heuristic comparable context and a unitless historical acquisition-pattern similarity. Not a calibrated probability and not a five-year forecast. Stage is withheld for deal targets and every deal or listing outcome label."
            />
            <QuantValuationPanel />
          </MotionSection>

          <MotionSection id="network-analysis" delay={0.2} className={SECTION}>
            <SectionHeader
              title="A Closer Look at the Network"
              description="How concentrated is the acquirer landscape? Honest statistical measures with transparent confidence intervals."
            />
            <NetworkAnalysisHonest />
          </MotionSection>

          <MotionSection
            id="competitive-analysis"
            delay={0.22}
            className={SECTION}
          >
            <SectionHeader
              title="Getting to Know the Acquirers"
              description="Who's been most active, what are they building, and how do their strategies compare?"
            />
            <CompetitiveAnalysisDashboard />
          </MotionSection>

          <MotionSection
            id="descriptive-scoring"
            delay={0.26}
            className={SECTION}
          >
            <SectionHeader
              title="Finding Companies Like Each Other"
              description="Which women's health companies share similar profiles? Explore natural groupings and see how they compare."
            />
            <CompanySimilarity />
          </MotionSection>

          <MotionSection id="similarity-indicators" className={SECTION}>
            <SectionHeader
              title="Exit Similarity Explorer"
              description="Deterministic context engine. Ordinal bands from fixed, disclosed factor weights. Not a fitted model and not a time-to-exit forecast. Acquired companies are a historical baseline; membership in the acquisitions array does not raise data coverage and assumption completeness."
            />
            <ExitPredictor />
          </MotionSection>

          <MotionSection
            id="white-space-analysis"
            delay={0.28}
            className={SECTION}
          >
            <SectionHeader
              title="White Space Analysis"
              description="Sectors with high company density but low M&A activity — where the next wave may form."
            />
            <WhiteSpaceAnalysis />
          </MotionSection>

          <MotionSection
            id="survival-analysis"
            delay={0.30}
            className={SECTION}
          >
            <SectionHeader
              title="Time from founding to announcement"
              description={`Descriptive Kaplan-Meier curves for companies in the top sectors with a founding year after 1990. ${COMPANY_YEAR_PANEL_LIMIT} No hypothesis test is published.`}
            />
            <SurvivalCurve />
          </MotionSection>
        </div>
      </details>
    </div>
  );
}
