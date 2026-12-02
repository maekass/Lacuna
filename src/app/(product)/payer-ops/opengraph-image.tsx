import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";
import { PAYER_OPS_SOCIAL_CARD } from "@/lib/seo/socialCards";

export const alt = PAYER_OPS_SOCIAL_CARD.alt;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderWorkspaceOgImage({
    title: PAYER_OPS_SOCIAL_CARD.title,
    subtitle: PAYER_OPS_SOCIAL_CARD.subtitle,
    tags: [...PAYER_OPS_SOCIAL_CARD.tags],
    eyebrow: PAYER_OPS_SOCIAL_CARD.eyebrow,
  });
}
