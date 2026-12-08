import ConsumerHealthPage from "@/app/sections/ConsumerHealthPage";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { CONSUMER_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import { buildWorkspaceCollectionJsonLd } from "@/lib/seo/structuredData";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(CONSUMER_PAGE);

export default async function Page() {
  const { census } = await getRequestDatasetSnapshot();
  return (
    <>
      <JsonLdScript
        data={buildWorkspaceCollectionJsonLd(
          census,
          "consumer_health",
          "/consumer",
        )}
      />
      <ConsumerHealthPage />
    </>
  );
}
