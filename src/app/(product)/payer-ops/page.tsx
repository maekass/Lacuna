import PayerOpsPage from "@/app/sections/PayerOpsPage";
import payerOpsSnapshot from "@/data/payer-ops-benchmarks.snapshot.json";
import { PAYER_OPS_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(PAYER_OPS_PAGE);

export default function Page() {
  const verifiedOn = payerOpsSnapshot.fetchedAt.slice(0, 10);
  return <PayerOpsPage sourcesLastVerified={verifiedOn} />;
}
