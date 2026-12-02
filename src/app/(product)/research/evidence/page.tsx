import type { Metadata } from "next";
import EvidenceAskPanel from "@/components/research/EvidenceAskPanel";
import { NOINDEX_ROBOTS } from "@/lib/seo/publicMetadata";
import { absoluteUrl } from "@/lib/seo/siteUrl";

export const metadata: Metadata = {
  title: "Evidence ask · Lacuna",
  description:
    "Ask a scoped question against dated public CMS excerpts and labeled Lacuna evidence. Answers abstain when support is missing.",
  alternates: { canonical: absoluteUrl("/research/evidence") },
  robots: NOINDEX_ROBOTS,
};

export default function EvidenceAskPage() {
  return <EvidenceAskPanel />;
}
