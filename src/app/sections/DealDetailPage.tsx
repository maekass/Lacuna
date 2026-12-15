import DossierPlaceNav from "@/components/deals/DossierPlaceNav";
import ExternalLink from "@/components/ui/ExternalLink";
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
  const workspaceCrumb = view.place?.scope === "consumer_health"
    ? { href: "/consumer", label: "Consumer health" }
    : { href: "/deals", label: "Deals" };

  return (
    <div className="min-w-0">
      <nav aria-label="Breadcrumb" className="mb-4 sm:mb-6">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-lacuna-blue/80 sm:text-sm">
          <li>
            <Link href="/" className="hover:text-lacuna-plum">Hub</Link>
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true">/</span>
            <Link href={workspaceCrumb.href} className="hover:text-lacuna-plum">
              {workspaceCrumb.label}
            </Link>
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-medium text-lacuna-plum">
              {acq.targetName}
            </span>
          </li>
        </ol>
      </nav>

      <DealDossierLead view={view} />

      {view.place ? <DossierPlaceNav place={view.place} /> : null}

      {acq.id === BIOTHERANOSTICS_DEAL_ID
        ? <BiotheranosticsDossierLink />
        : null}

      <DealReadingGuide guide={view.readingGuide} />

      <DealCloseTimeline view={view} />

      <MotionSection className="mb-10 mt-6 overflow-hidden rounded-xl border border-border bg-border">
        <div className="grid grid-cols-1 gap-px md:grid-cols-3">
          <DealEconomicsCard flush view={view} />
          <div className="bg-background p-4 sm:p-5">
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
                          <ExternalLink
                            href={source}
                            className="inline-flex max-w-full items-center gap-1 truncate text-lacuna-blue hover:text-lacuna-plum hover:underline"
                            title={source}
                          >
                            <span className="truncate">
                              {sourceLabel(source)}
                            </span>
                            <span aria-hidden="true">↗</span>
                          </ExternalLink>
                        )
                        : <span>{source}</span>}
                    </li>
                  ))}
                </ul>
              )
              : null}
          </div>
          <div className="bg-background p-4 sm:p-5">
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
        </div>
        {acq.strategicRationale
          ? (
            <div className="border-t border-border bg-background p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-lacuna-plum">
                Why this buyer
              </h2>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-lacuna-blue/70">
                Curated copy from the verified dataset — not an 8-K LLM summary
              </p>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue">
                {acq.strategicRationale}
              </p>
            </div>
          )
          : null}
      </MotionSection>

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
            className="rounded-full border border-border px-3 py-1 text-xs font-medium text-lacuna-plum hover:bg-lacuna-lavender/20"
          >
            Verified deals network
          </Link>
          {view.place
            ? (
              <Link
                href={view.place.listHref}
                className="rounded-full border border-border px-3 py-1 text-xs font-medium text-lacuna-plum hover:bg-lacuna-lavender/20"
              >
                {view.place.scopeLabel} transaction list
              </Link>
            )
            : null}
          <Link
            href="/methods#data-quality"
            className="rounded-full border border-border px-3 py-1 text-xs font-medium text-lacuna-plum hover:bg-lacuna-lavender/20"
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
