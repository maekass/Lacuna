import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";
import { RESEARCH_SOCIAL_CARD } from "@/lib/seo/socialCards";

export const alt = RESEARCH_SOCIAL_CARD.alt;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderWorkspaceOgImage({
    title: RESEARCH_SOCIAL_CARD.title,
    subtitle: RESEARCH_SOCIAL_CARD.subtitle,
    tags: [...RESEARCH_SOCIAL_CARD.tags],
  });
}
