import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";
import { METHODS_EVALS_SOCIAL_CARD } from "@/lib/seo/socialCards";

export const alt = METHODS_EVALS_SOCIAL_CARD.alt;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderWorkspaceOgImage({
    title: METHODS_EVALS_SOCIAL_CARD.title,
    subtitle: METHODS_EVALS_SOCIAL_CARD.subtitle,
    tags: [...METHODS_EVALS_SOCIAL_CARD.tags],
    eyebrow: METHODS_EVALS_SOCIAL_CARD.eyebrow,
  });
}
