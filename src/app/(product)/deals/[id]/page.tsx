import { notFound } from "next/navigation";
import DealDetailPage from "@/app/sections/DealDetailPage";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { getStaticVerifiedDataset } from "@/lib/data/staticDataset";
import { getDealById, getDealDetailView } from "@/lib/deals";
import { dealPageMetadata } from "@/lib/seo/publicMetadata";
import { buildDealJsonLd } from "@/lib/seo/structuredData";

export const revalidate = 86_400;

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
  return dealPageMetadata(getDealById(getStaticVerifiedDataset(), id));
}

export default async function Page({ params }: PageProps) {
  const { id } = await params;
  const dataset = getStaticVerifiedDataset();
  const view = getDealDetailView(dataset, id);
  if (!view) {
    notFound();
  }
  return (
    <>
      <JsonLdScript
        data={buildDealJsonLd(view.deal, dataset.provenance.lastUpdated)}
      />
      <DealDetailPage view={view} />
    </>
  );
}
