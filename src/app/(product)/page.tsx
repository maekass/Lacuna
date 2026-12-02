import HubPage from "@/app/sections/HubPage";
import VerifiedDealDirectory from "@/components/deals/VerifiedDealDirectory";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getDatasetChangelog } from "@/lib/data/getDatasetChangelog";
import { workspaceDealLinks } from "@/lib/deals/verifiedDealLinks";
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
  const recentDeals = workspaceDealLinks(full, "med_biotech", 8);
  return (
    <HubPage
      changelog={changelog}
      empowermentInsight={empowermentInsight}
      dealDirectory={
        <VerifiedDealDirectory
          id="recent-transactions"
          heading="Recent verified transactions"
          summary="Newest announcements in the medicine and biotech workspace. Each name opens that dossier."
          links={recentDeals}
          moreHref="/deals#verified-transactions"
          moreLabel="All verified transactions"
        />
      }
    />
  );
}
