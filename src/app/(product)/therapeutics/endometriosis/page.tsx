import type { Metadata } from "next";
import EndometriosisDiagnostics from "@/components/therapeutics/EndometriosisDiagnostics";
import { NOINDEX_ROBOTS } from "@/lib/seo/publicMetadata";

export const metadata: Metadata = {
  title: "Lacuna · Endometriosis therapeutics diagnostic",
  description:
    "Developer inspection of the endometriosis therapeutics reference graph.",
  robots: NOINDEX_ROBOTS,
};

export default function Page() {
  return <EndometriosisDiagnostics />;
}
