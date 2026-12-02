import HubPage from "@/app/sections/HubPage";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getDatasetChangelog } from "@/lib/data/getDatasetChangelog";
import { HOME_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import {
  buildPatientEmpowermentSnapshot,
  toPatientEmpowermentInsightData,
} from "@/lib/research/patientEmpowermentPipeline";

export const metadata = publicPageMetadata(HOME_PAGE);

export const revalidate = 86_400;

export default async function Page() {
  const { full } = await getRequestDatasetSnapshot();
  const changelog = getDatasetChangelog(full);
  const empowermentInsight = toPatientEmpowermentInsightData(
    buildPatientEmpowermentSnapshot(full),
  );
  return (
    <HubPage
      changelog={changelog}
      empowermentInsight={empowermentInsight}
    />
  );
}
