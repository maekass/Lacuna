import ClaimIntegrityDetail from "@/components/oncology/ClaimIntegrityDetail";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = noindexPageMetadata({
  title: "Oncology claim record",
  description:
    "Exact claim, linked evidence, suggested classification, and human review history.",
});

export default async function Page(
  props: { params: Promise<{ id: string }> },
) {
  const { id } = await props.params;
  return <ClaimIntegrityDetail claimId={id} />;
}
