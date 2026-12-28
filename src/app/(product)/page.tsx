import HubPage from "@/app/sections/HubPage";
import VerifiedDealDirectory from "@/components/deals/VerifiedDealDirectory";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getDatasetChangelog } from "@/lib/data/getDatasetChangelog";
import { workspaceDealLinks } from "@/lib/deals/verifiedDealLinks";
import { HOME_PAGE } from "@/lib/seo/pageCopy";
import { hubLayoutFromView } from "@/lib/navigation/homeDestinations";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = publicPageMetadata(HOME_PAGE);

export const revalidate = 86_400;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const { full } = await getRequestDatasetSnapshot();
  const changelog = getDatasetChangelog(full);
  const recentDeals = workspaceDealLinks(full, "med_biotech", 8);
  const layout = hubLayoutFromView((await searchParams).view);
  return (
    <HubPage
      changelog={changelog}
      layout={layout}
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
