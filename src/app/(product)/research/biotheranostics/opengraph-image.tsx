import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  renderWorkspaceOgImage,
} from "@/lib/og/workspaceImage";
import { BIOTHERANOSTICS_SOCIAL_CARD } from "@/lib/seo/socialCards";

export const alt = BIOTHERANOSTICS_SOCIAL_CARD.alt;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderWorkspaceOgImage({
    title: BIOTHERANOSTICS_SOCIAL_CARD.title,
    subtitle: BIOTHERANOSTICS_SOCIAL_CARD.subtitle,
    tags: [...BIOTHERANOSTICS_SOCIAL_CARD.tags],
    eyebrow: BIOTHERANOSTICS_SOCIAL_CARD.eyebrow,
  });
}
