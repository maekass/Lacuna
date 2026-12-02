import ClaimIntegrityRegistry from "@/components/oncology/ClaimIntegrityRegistry";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = noindexPageMetadata({
  title: "Oncology Claim-Integrity Monitor",
  description:
    "Analyst workspace for comparing dated oncology claims with public evidence. Evidence consistency only.",
  path: "/research/oncology/claim-integrity",
});

export default function Page() {
  return <ClaimIntegrityRegistry />;
}
