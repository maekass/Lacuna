import EndometriosisDiagnostics from "@/components/therapeutics/EndometriosisDiagnostics";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = noindexPageMetadata({
  title: "Endometriosis therapeutics diagnostic",
  description:
    "Developer inspection of the endometriosis therapeutics reference graph.",
});

export default function Page() {
  return <EndometriosisDiagnostics />;
}
