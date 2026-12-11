import DealCloseTimeline from "@/components/DealCloseTimeline";
import DealReadingGuide from "@/components/DealReadingGuide";
import DealComparableTables from "@/components/DealComparableTables";
import DealDossierLead from "@/components/DealDossierLead";
import DealEconomicsCard from "@/components/DealEconomicsCard";
import DealEmpowermentContext from "@/components/DealEmpowermentContext";
import DealKeyedRegulatoryCitations from "@/components/DealKeyedRegulatoryCitations";
import DealTargetLastKnownValuation from "@/components/DealTargetLastKnownValuation";
import DealVerifiedProvenance from "@/components/DealVerifiedProvenance";
import SampleBoundaryNote from "@/components/SampleBoundaryNote";
import AssayReadinessCard from "@/components/AssayReadinessCard";
import EvidenceLadder from "@/components/EvidenceLadder";
import MotionSection from "@/components/ui/MotionSection";
import type { DealDetailView } from "@/lib/deals";
import DealRecordTools from "@/components/twenty-first/DealRecordTools";
import {
  considerationCaption,
  missingConsiderationText,
} from "@/lib/deals/dealDossierCopy";
import Link from "next/link";
import BiotheranosticsDossierLink from "@/components/BiotheranosticsDossierLink";
import { BIOTHERANOSTICS_DEAL_ID } from "@/lib/research/biotheranosticsDossier";

const EVIDENCE_CLASS_LABELS: Record<string, string> = {
  diagnostic_genomic: "Diagnostic / genomic",
  clinical_therapeutic: "Clinical / therapeutic",
  fertility_science: "Fertility science",
  care_delivery: "Care delivery",
  consumer_wellness: "Consumer wellness",
  portfolio_investment: "Portfolio investment",
};

function sourceLabel(source: string): string {
  try {
    const hostname = new URL(source).hostname.replace(/^www\./, "");
    if (hostname === "sec.gov") return "SEC";
    return hostname;
  } catch {
    return source;
  }
}

export default function DealDetailPage({ view }: { view: DealDetailView }) {
  const { deal, ladder, comparables, adjacencyNotPeers, acquirerDeals } = view;
  const acq = deal.acquisition;
  const evidenceLabel = deal.target.evidenceClass
    ? EVIDENCE_CLASS_LABELS[deal.target.evidenceClass] ??
      deal.target.evidenceClass
    : null;
  const foundedLabel = deal.target.founded
    ? `Founded ${String(deal.target.founded)}`
    : null;

  return (
    <div className="min-w-0">
      <nav className="mb-4 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs sm:mb-6 sm:text-sm text-lacuna-blue/80">
        <Link href="/" className="hover:text-lacuna-plum">Hub</Link>
        <span className="hidden sm:inline mx-1">/</span>
        <Link href="/deals" className="hover:text-lacuna-plum">Deals</Link>
        <span className="hidden sm:inline mx-1">/</span>
        <span className="w-full truncate text-lacuna-plum sm:w-auto sm:max-w-[12rem] md:max-w-none">
          {acq.targetName}
        </span>
      </nav>

      <DealRecordTools
        slice={{
          targetName: deal.target.name,
          acquirerName: deal.acquirer.name,
          sector: deal.target.sector,
          dealType: acq.dealType,
          announcedLabel: view.announcedLabel,
          closedLabel: view.closedLabel,
          source: acq.source,
          amountLabel: considerationCaption(
            typeof acq.dealValue === "number",
            acq.dealValueNote,
          ),
          valueText: typeof acq.dealValue === "number"
            ? `$${acq.dealValue.toLocaleString("en-US")}M`
            : missingConsiderationText(acq.dealValueNote),
          valueNote: typeof acq.dealValue === "number"
            ? acq.dealValueNote?.trim() || null
            : null,
          comparableCount: comparables.length,
          acquirerDealCount: acquirerDeals.length,
          datasetUpdated: view.datasetUpdated,
          otherDeals: acquirerDeals.map((row) => ({
            href: `/deals/${row.id}`,
            title: `${row.targetName} — ${row.acquirerName}`,
            announcedLabel: row.announcedLabel,
          })),
        }}
      />

      <DealDossierLead view={view} />

      {acq.id === BIOTHERANOSTICS_DEAL_ID
        ? <BiotheranosticsDossierLink />
        : null}

      <DealReadingGuide guide={view.readingGuide} />

      <DealCloseTimeline view={view} />

      <MotionSection className="mb-10 mt-6 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
        <DealEconomicsCard view={view} />
        <div className="rounded-xl border border-lacuna-lavender/40 bg-white/90 p-4 sm:p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-lacuna-plum/80">
            Target
          </h2>
          <p className="mt-2 font-semibold text-lacuna-plum">
            {deal.target.name}
          </p>
          <p className="text-sm text-lacuna-blue">
            {deal.target.sector}
            {evidenceLabel ? ` · ${evidenceLabel}` : ""}
          </p>
          <p className="mt-1 text-xs text-lacuna-blue/80">
            {[
              deal.target.hq ? `HQ ${deal.target.hq}` : null,
              foundedLabel,
            ].filter(Boolean).join(" · ")}
          </p>
          {view.targetLastKnownValuation
            ? (
              <DealTargetLastKnownValuation
                companyId={deal.target.id}
                valuation={view.targetLastKnownValuation}
              />
            )
            : null}
          {deal.target.description
            ? (
              <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
                {deal.target.description}
              </p>
            )
            : null}
          {deal.target.sources && deal.target.sources.length > 0
            ? (
              <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-lacuna-blue/70">
                {deal.target.sources.slice(0, 3).map((source) => (
                  <li key={source} className="min-w-0">
                    {(source.startsWith("http://") ||
                        source.startsWith("https://"))
                      ? (
                        <a
                          href={source}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-full items-center gap-1 truncate text-lacuna-blue hover:text-lacuna-plum hover:underline"
                          title={source}
                        >
                          <span className="truncate">
                            {sourceLabel(source)}
                          </span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      )
                      : <span>{source}</span>}
                  </li>
                ))}
              </ul>
            )
            : null}
        </div>
        <div className="rounded-xl border border-lacuna-lavender/40 bg-white/90 p-4 sm:p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-lacuna-plum/80">
            Acquirer
          </h2>
          <p className="mt-2 font-semibold text-lacuna-plum">
            {deal.acquirer.name}
            {deal.acquirer.ticker ? ` (${deal.acquirer.ticker})` : ""}
          </p>
          <p className="text-sm text-lacuna-blue">{deal.acquirer.sector}</p>
          <p className="mt-1 text-xs text-lacuna-blue/80">
            HQ {deal.acquirer.hq}
          </p>
          {deal.acquirer.description
            ? (
              <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
                {deal.acquirer.description}
              </p>
            )
            : null}
        </div>
      </MotionSection>

      {acq.strategicRationale
        ? (
          <MotionSection delay={0.05} className="mb-10">
            <h2 className="text-lg font-semibold text-lacuna-plum">
              Why this buyer
            </h2>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-lacuna-blue/70">
              Curated copy from the verified dataset — not an 8-K LLM summary
            </p>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue">
              {acq.strategicRationale}
            </p>
          </MotionSection>
        )
        : null}

      <DealKeyedRegulatoryCitations citations={view.regulatoryCitations} />

      <MotionSection delay={0.08} className="mb-10">
        <h2 className="mb-3 text-lg font-semibold text-lacuna-plum">
          Evidence ladder
        </h2>
        <EvidenceLadder ladder={ladder} />
        <div className="mt-6">
          <AssayReadinessCard companyIdentifier={deal.target.name} />
        </div>
      </MotionSection>

      <MotionSection delay={0.1} className="mb-10">
        <DealComparableTables
          sector={deal.target.sector}
          acquirerName={deal.acquirer.name}
          peers={comparables}
          adjacencyNotPeers={adjacencyNotPeers}
          acquirerDeals={acquirerDeals}
        />
      </MotionSection>

      <MotionSection delay={0.12} className="mb-10">
        <h2 className="mb-3 text-lg font-semibold text-lacuna-plum">
          Patient empowerment context
        </h2>
        <DealEmpowermentContext context={view.empowerment} />
      </MotionSection>

      <MotionSection delay={0.14} className="mb-10">
        <h2 className="text-lg font-semibold text-lacuna-plum">
          Related verified workspaces
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={`/deals?highlight=${
              encodeURIComponent(deal.target.id)
            }#network`}
            className="rounded-full border border-lacuna-lavender/50 px-3 py-1 text-xs font-medium text-lacuna-plum hover:bg-lacuna-lavender/20"
          >
            Verified deals network
          </Link>
          <Link
            href="/methods#data-quality"
            className="rounded-full border border-lacuna-lavender/50 px-3 py-1 text-xs font-medium text-lacuna-plum hover:bg-lacuna-lavender/20"
          >
            Methods &amp; limitations
          </Link>
        </div>
      </MotionSection>

      <MotionSection>
        <SampleBoundaryNote className="mb-3" />
        <DealVerifiedProvenance line={view.provenanceLine} />
      </MotionSection>
    </div>
  );
}
