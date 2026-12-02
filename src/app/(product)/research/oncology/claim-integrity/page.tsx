import type { Metadata } from "next";
import ClaimIntegrityRegistry from "@/components/oncology/ClaimIntegrityRegistry";
import { NOINDEX_ROBOTS } from "@/lib/seo/publicMetadata";

export const metadata: Metadata = {
  title: "Oncology Claim-Integrity Monitor · Lacuna",
  description:
    "Analyst workspace for comparing dated oncology claims with public evidence. Evidence consistency only.",
  alternates: { canonical: "/research/oncology/claim-integrity" },
  robots: NOINDEX_ROBOTS,
};

export default function Page() {
  return <ClaimIntegrityRegistry />;
}
