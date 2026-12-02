import { notFound } from "next/navigation";
import DealDetailPage from "@/app/sections/DealDetailPage";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { getDealById, getDealDetailView } from "@/lib/deals";
import { dealPageMetadata } from "@/lib/seo/publicMetadata";
import { buildDealJsonLd } from "@/lib/seo/structuredData";

export const revalidate = 86_400;

/** Ids outside the bundled file still render from the active dataset. */
export const dynamicParams = true;

interface PageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  const dataset = getStaticVerifiedDataset();
  return dataset.acquisitions.map((a) => ({ id: a.id }));
}

export async function generateMetadata(
  { params }: PageProps,
) {
  const { id } = await params;
  const { full } = await getRequestDatasetSnapshot();
  return dealPageMetadata(getDealById(full, id));
}

export default async function Page({ params }: PageProps) {
  const { id } = await params;
  const { full } = await getRequestDatasetSnapshot();
  const view = getDealDetailView(full, id);
  if (!view) {
    notFound();
  }
  return (
    <>
      <JsonLdScript
        data={buildDealJsonLd(view.deal, full.provenance.lastUpdated)}
      />
      <DealDetailPage view={view} />
    </>
  );
}
