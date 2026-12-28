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
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
