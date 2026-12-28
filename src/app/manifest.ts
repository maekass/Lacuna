import type { MetadataRoute } from "next";
import { SITE_BRAND, SITE_DESCRIPTION, SITE_FULL_NAME } from "@/lib/site";

/** Web app manifest. Names match the public brand strings. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_FULL_NAME,
    short_name: SITE_BRAND,
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#faf7f8",
    theme_color: "#faf7f8",
    icons: [
      {
        src: "/favicon-v2.ico",
        sizes: "any",
        type: "image/x-icon",
      },
      {
        src: "/l-icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
