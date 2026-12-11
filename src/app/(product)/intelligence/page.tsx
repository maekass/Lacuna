import IntelligencePage from "@/app/sections/IntelligencePage";
import CatalystWatchlistSection from "@/components/CatalystWatchlistSection";
import DataPipelineStatus from "@/components/DataPipelineStatus";
import { getDataMode } from "@/lib/data/datasetProvider";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { loadSummaryPipelines } from "@/lib/ingestion/loadSummaryPipelines";
import { INTELLIGENCE_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import { watchlistProvenanceLine } from "@/lib/watchlist/watchlistProvenance";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(INTELLIGENCE_PAGE);

export default async function Page() {
  const pipelines = getDataMode() === "db"
    ? await loadSummaryPipelines()
    : undefined;
  const { full, census } = await getRequestDatasetSnapshot();
  return (
    <IntelligencePage
      pipelinePanel={<DataPipelineStatus flush pipelines={pipelines} />}
      catalystWatchlist={<CatalystWatchlistSection />}
      v11AcquirerNames={full.acquirers.map((row) => row.name)}
      watchlistProvenance={watchlistProvenanceLine(
        census.datasetVersion ?? "verified file",
        census.curated.acquisitionCount,
      )}
    />
  );
}
