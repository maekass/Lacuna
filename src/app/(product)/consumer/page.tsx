import { Suspense } from "react";
import ConsumerHealthPage from "@/app/sections/ConsumerHealthPage";
import AcquirerFilteredDirectory from "@/components/deals/AcquirerFilteredDirectory";
import VerifiedDealDirectory from "@/components/deals/VerifiedDealDirectory";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { workspaceDealLinks } from "@/lib/deals/verifiedDealLinks";
import { CONSUMER_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import { buildWorkspaceCollectionJsonLd } from "@/lib/seo/structuredData";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(CONSUMER_PAGE);

export default async function Page() {
  const { full, census } = await getRequestDatasetSnapshot();
  const deals = workspaceDealLinks(full, "consumer_health");
  return (
    <>
      <JsonLdScript
        data={buildWorkspaceCollectionJsonLd(
          census,
          "consumer_health",
          "/consumer",
        )}
      />
      <ConsumerHealthPage
        dealDirectory={
          <Suspense
            fallback={
              <VerifiedDealDirectory
                id="transactions"
                heading="Verified transactions"
                summary="Newest announcement first. Each name opens that dossier. This list is the consumer-health workspace only."
                links={deals}
              />
            }
          >
            <AcquirerFilteredDirectory
              id="transactions"
              heading="Verified transactions"
              summary="Newest announcement first. Each name opens that dossier. This list is the consumer-health workspace only."
              links={deals}
            />
          </Suspense>
        }
      />
    </>
  );
}
