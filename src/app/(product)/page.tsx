import HubPage from "@/app/sections/HubPage";
import { getDataMode, getVerifiedDataset } from "@/lib/data/datasetProvider";
import { getDatasetChangelog } from "@/lib/data/getDatasetChangelog";
import { buildPublicDatasetCensus } from "@/lib/data/publicDatasetCensus";
import { assessPrimaryResearchPath } from "@/lib/deals/primaryResearchPath";

export const revalidate = 86_400;

export default async function Page() {
  const dataset = await getVerifiedDataset();
  const changelog = getDatasetChangelog(dataset);
  const census = buildPublicDatasetCensus(dataset, {
    dataMode: getDataMode(),
  });
  const primaryPath = assessPrimaryResearchPath(dataset);
  return (
    <HubPage
      changelog={changelog}
      census={census}
      primaryPath={primaryPath}
    />
  );
}
