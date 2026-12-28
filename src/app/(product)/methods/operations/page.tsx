import { OperationsDesk } from "@/components/operations/OperationsDesk";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { buildOperationsModel } from "@/lib/operations/model";
import { OPERATIONS_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = publicPageMetadata(OPERATIONS_PAGE);

/** Coverage, pilot checks, and the stakeholder brief for the verified file. */
export default async function OperationsPage() {
  const { full } = await getRequestDatasetSnapshot();
  const model = buildOperationsModel(full);
  return <OperationsDesk model={model} />;
}
