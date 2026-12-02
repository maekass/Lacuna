import MethodsPage from "@/app/sections/MethodsPage";
import DataQualitySection from "@/components/DataQualitySection";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getDatasetChangelog } from "@/lib/data/getDatasetChangelog";
import { METHODS_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(METHODS_PAGE);

export default async function Page() {
  const { full } = await getRequestDatasetSnapshot();
  const changelog = getDatasetChangelog(full);
  return (
    <MethodsPage changelog={changelog} dataQuality={<DataQualitySection />} />
  );
}
