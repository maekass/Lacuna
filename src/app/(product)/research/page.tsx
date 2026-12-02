import ResearchPage from "@/app/sections/ResearchPage";
import { getVerifiedDataset } from "@/lib/data/datasetProvider";
import {
  buildPatientEmpowermentSnapshot,
  toPatientEmpowermentInsightData,
} from "@/lib/research/patientEmpowermentPipeline";
import { buildTrialToTransactionSnapshot } from "@/lib/research/trialToTransactionPipeline";
import { RESEARCH_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(RESEARCH_PAGE);

export default async function Page() {
  const dataset = await getVerifiedDataset();
  const empowermentSnapshot = buildPatientEmpowermentSnapshot(dataset);
  const empowermentInsight = toPatientEmpowermentInsightData(
    empowermentSnapshot,
  );
  const spaceWhSnapshot = buildTrialToTransactionSnapshot(dataset);
  return (
    <ResearchPage
      empowermentSnapshot={empowermentSnapshot}
      empowermentInsight={empowermentInsight}
      spaceWhSnapshot={spaceWhSnapshot}
    />
  );
}
