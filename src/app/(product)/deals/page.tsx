import DealsPage from "@/app/sections/DealsPage";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { DEALS_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import { buildWorkspaceCollectionJsonLd } from "@/lib/seo/structuredData";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(DEALS_PAGE);

export default async function Page() {
  const { census } = await getRequestDatasetSnapshot();
  return (
    <>
      <JsonLdScript
        data={buildWorkspaceCollectionJsonLd(census, "med_biotech", "/deals")}
      />
      <DealsPage />
    </>
  );
}
