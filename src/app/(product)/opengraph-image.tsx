import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";
import { HOME_SOCIAL_CARD } from "@/lib/seo/socialCards";

export const alt = HOME_SOCIAL_CARD.alt;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderWorkspaceOgImage({
    title: HOME_SOCIAL_CARD.title,
    subtitle: HOME_SOCIAL_CARD.subtitle,
    tags: [...HOME_SOCIAL_CARD.tags],
    eyebrow: HOME_SOCIAL_CARD.eyebrow,
  });
}
