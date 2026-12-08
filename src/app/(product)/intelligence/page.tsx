import IntelligencePage from "@/app/sections/IntelligencePage";
import CatalystWatchlistSection from "@/components/CatalystWatchlistSection";
import DataPipelineStatus from "@/components/DataPipelineStatus";
import { getDataMode } from "@/lib/data/datasetProvider";
import { loadSummaryPipelines } from "@/lib/ingestion/loadSummaryPipelines";
import { INTELLIGENCE_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(INTELLIGENCE_PAGE);

export default async function Page() {
  const pipelines = getDataMode() === "db"
    ? await loadSummaryPipelines()
    : undefined;
  return (
    <IntelligencePage
      pipelinePanel={<DataPipelineStatus pipelines={pipelines} />}
      catalystWatchlist={<CatalystWatchlistSection />}
    />
  );
}
