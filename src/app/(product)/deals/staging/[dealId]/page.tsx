import StagingDealDetailPage from "@/app/sections/StagingDealDetailPage";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ dealId: string }>;
}

export const metadata = noindexPageMetadata({
  title: "Staging deal dossier",
  description:
    "Candidate M&A row awaiting human review — not verified until promoted with attested sources.",
});

export default async function Page({ params }: PageProps) {
  const { dealId } = await params;
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <StagingDealDetailPage dealId={dealId} />
    </main>
  );
}
