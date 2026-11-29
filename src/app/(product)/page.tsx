import HubPage from "@/app/sections/HubPage";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getDatasetChangelog } from "@/lib/data/getDatasetChangelog";
import {
  buildPatientEmpowermentSnapshot,
  toPatientEmpowermentInsightData,
} from "@/lib/research/patientEmpowermentPipeline";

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
