import BiotheranosticsDossier from "@/components/BiotheranosticsDossier";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { biotheranosticsPageInput } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import { buildBiotheranosticsJsonLd } from "@/lib/seo/structuredData";

export const metadata = publicPageMetadata(biotheranosticsPageInput());

export default function Page() {
  return (
    <>
      <JsonLdScript data={buildBiotheranosticsJsonLd()} />
      <BiotheranosticsDossier />
    </>
  );
}
