import { Suspense } from "react";
import DealsPage from "@/app/sections/DealsPage";
import AcquirerFilteredDirectory from "@/components/deals/AcquirerFilteredDirectory";
import VerifiedDealDirectory from "@/components/deals/VerifiedDealDirectory";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { workspaceDealLinks } from "@/lib/deals/verifiedDealLinks";
import { DEALS_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import { buildWorkspaceCollectionJsonLd } from "@/lib/seo/structuredData";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(DEALS_PAGE);

export default async function Page() {
  const { full, census } = await getRequestDatasetSnapshot();
  const deals = workspaceDealLinks(full, "med_biotech");
  return (
    <>
      <JsonLdScript
        data={buildWorkspaceCollectionJsonLd(census, "med_biotech", "/deals")}
      />
      <DealsPage
        dealDirectory={
          <Suspense
            fallback={
              <VerifiedDealDirectory
                heading="Verified transactions"
                summary="Newest announcement first. Each name opens that dossier."
                links={deals}
              />
            }
          >
            <AcquirerFilteredDirectory
              heading="Verified transactions"
              summary="Newest announcement first. Each name opens that dossier."
              links={deals}
            />
          </Suspense>
        }
      />
    </>
  );
}
