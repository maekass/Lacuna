import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";
import { OPERATIONS_SOCIAL_CARD } from "@/lib/seo/socialCards";

export const alt = OPERATIONS_SOCIAL_CARD.alt;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderWorkspaceOgImage({
    title: OPERATIONS_SOCIAL_CARD.title,
    subtitle: OPERATIONS_SOCIAL_CARD.subtitle,
    tags: [...OPERATIONS_SOCIAL_CARD.tags],
    eyebrow: OPERATIONS_SOCIAL_CARD.eyebrow,
  });
}
