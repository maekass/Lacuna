import { serializeJsonLd } from "@/lib/seo/structuredData";

/** Structured data for a public page. JSON-LD is data, so this is a plain script. */
export default function JsonLdScript(
  { data }: { data: Record<string, unknown> },
) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
