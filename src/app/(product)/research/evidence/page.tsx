import EvidenceAskPanel from "@/components/research/EvidenceAskPanel";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = noindexPageMetadata({
  title: "Evidence ask",
  description:
    "Ask a scoped question against dated public CMS excerpts and labeled Lacuna evidence. Answers abstain when support is missing.",
  path: "/research/evidence",
});

export default function EvidenceAskPage() {
  return <EvidenceAskPanel />;
}
