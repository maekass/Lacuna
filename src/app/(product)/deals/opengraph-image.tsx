import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";
import { DEALS_SOCIAL_CARD } from "@/lib/seo/socialCards";

export const alt = DEALS_SOCIAL_CARD.alt;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderWorkspaceOgImage({
    title: DEALS_SOCIAL_CARD.title,
    subtitle: DEALS_SOCIAL_CARD.subtitle,
    tags: [...DEALS_SOCIAL_CARD.tags],
  });
}
