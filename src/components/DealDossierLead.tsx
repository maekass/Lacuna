import DealCitationNotice from "@/components/DealCitationNotice";
import DealClassification from "@/components/DealClassification";
import DealDetailActions from "@/components/DealDetailActions";
import type { DealDetailView } from "@/lib/deals";
import {
  dealDocumentTitle,
  dealStatusSentence,
} from "@/lib/deals/dealDossierCopy";
import { FEATURED_DEAL_ID } from "@/lib/deals/dealTypes";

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

/** Descriptive heading and the dates the verified row actually stores. */
export default function DealDossierLead({ view }: { view: DealDetailView }) {
  const { deal } = view;
  const acq = deal.acquisition;
  const sector = deal.target.sector.trim();
  const structure = acq.dealStructure &&
      acq.dealStructure.trim() !== acq.dealType.trim()
    ? ` · ${acq.dealStructure}`
    : "";

  return (
    <header className="mb-8">
      <h1 className="lacuna-gradient-text text-2xl font-bold leading-tight sm:text-3xl md:text-4xl">
        {dealDocumentTitle(deal)}
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-lacuna-blue sm:text-base">
        {acq.dealType}
        {structure}
        {deal.acquirer.ticker ? ` · ${deal.acquirer.ticker}` : ""}
        {sector ? `. Recorded sector: ${sector}.` : "."} {view.fieldCitations
            .dealUnresolved
          ? `Recorded announcement date ${view.announcedLabel}.`
          : dealStatusSentence(
            view.announcedLabel,
            view.closedLabel,
            view.classification.status,
          )}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue/80">
        {acq.id === FEATURED_DEAL_ID
          ? "Opened from the homepage as one sourced example. It is not a representative transaction."
          : "One record in the curated file. It does not stand in for the rest of the file."}
      </p>
      <p className="mt-2 text-xs text-lacuna-blue/70">
        Dataset updated {view.datasetUpdated}.
      </p>
      <DealCitationNotice unresolved={view.fieldCitations.dealUnresolved} />
      <DealClassification classification={view.classification} />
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
  );
}
