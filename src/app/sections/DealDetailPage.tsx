import DealCloseTimeline from "@/components/DealCloseTimeline";
import DealReadingGuide from "@/components/DealReadingGuide";
import DealComparableTables from "@/components/DealComparableTables";
import DealDetailActions from "@/components/DealDetailActions";
import DealEconomicsCard from "@/components/DealEconomicsCard";
import DealEmpowermentContext from "@/components/DealEmpowermentContext";
import DealKeyedRegulatoryCitations from "@/components/DealKeyedRegulatoryCitations";
import DealTargetLastKnownValuation from "@/components/DealTargetLastKnownValuation";
import DealVerifiedProvenance from "@/components/DealVerifiedProvenance";
import SampleBoundaryNote from "@/components/SampleBoundaryNote";
import EvidenceLadder from "@/components/EvidenceLadder";
import MotionSection from "@/components/ui/MotionSection";
import type { DealDetailView } from "@/lib/deals";
import Link from "next/link";
import BiotheranosticsDossierLink from "@/components/BiotheranosticsDossierLink";
import { FEATURED_DEAL_ID } from "@/lib/deals/dealTypes";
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

function briefFileName(
  target: string,
  acquirer: string,
  announced: string,
): string {
  const slug = `${target}-${acquirer}-${announced.slice(0, 4)}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug}.md`;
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

      <header className="mb-8">
        <h1 className="lacuna-gradient-text text-2xl font-bold leading-tight sm:text-3xl md:text-4xl">
          {acq.targetName}
          <br className="sm:hidden" />
          <span className="text-lacuna-blue/60 sm:mx-2">→</span>
          <br className="sm:hidden" />
          {acq.acquirerName}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-lacuna-blue sm:text-base">
          {acq.dealType}
          {acq.dealStructure ? ` · ${acq.dealStructure}` : ""}
          {deal.acquirer.ticker ? ` · ${deal.acquirer.ticker}` : ""}
          {` · announced ${view.announcedLabel}`}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-lacuna-blue/80">
          {acq.id === FEATURED_DEAL_ID
            ? "Opened from the homepage as one sourced example. It is not a representative transaction."
            : "One record in the curated file. It does not stand in for the rest of the file."}
        </p>
        <DealDetailActions
          targetId={deal.target.id}
          briefMarkdown={view.briefMarkdown}
          downloadName={briefFileName(
            acq.targetName,
            acq.acquirerName,
            acq.announcedDate,
          )}
        />
      </header>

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
