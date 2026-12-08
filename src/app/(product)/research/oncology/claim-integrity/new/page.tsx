import NewOncologyClaimForm from "@/components/oncology/NewOncologyClaimForm";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = noindexPageMetadata({
  title: "Record an oncology claim",
  description:
    "Capture the exact wording of a dated oncology claim for evidence comparison.",
});

export default function Page() {
  return <NewOncologyClaimForm />;
}
