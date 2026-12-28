import type { Metadata, Viewport } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import {
  Bodoni_Moda,
  Jost,
  Ovo,
  Parisienne,
  Source_Serif_4,
} from "next/font/google";
import Providers from "@/components/Providers";
import JsonLdScript from "@/components/seo/JsonLdScript";
import {
  HOME_TITLE,
  SITE_AUTHOR_NAME,
  SITE_BRAND,
  SITE_DESCRIPTION,
  TITLE_TEMPLATE,
} from "@/lib/site";
import { SHARED_SOCIAL_IMAGE } from "@/lib/seo/socialCards";
import { absoluteUrl, siteMetadataBase } from "@/lib/seo/siteUrl";
import { buildSiteJsonLd } from "@/lib/seo/structuredData";
import "./globals.css";

/** Heavy Didone for poster-scale titles. Optical size keeps small headings open. */
const display = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  display: "swap",
  axes: ["opsz"],
});

/** Calligraphy for the wordmark and short name lines. */
const script = Parisienne({
  variable: "--font-parisienne",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

/** Light elegant serif for secondary names (single weight — do not faux-bold). */
const elegant = Ovo({
  variable: "--font-ovo",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

/** Reading text. Didone is reserved for display sizes. */
const body = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  display: "swap",
  axes: ["opsz"],
});

/** Small caps and interface chrome under the script and Didone lines. */
const label = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  display: "swap",
});

const luxuryType = [
  display.variable,
  script.variable,
  elegant.variable,
  body.variable,
  label.variable,
].join(" ");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#faf7f8",
};

export const metadata: Metadata = {
  title: {
    default: HOME_TITLE,
    template: TITLE_TEMPLATE,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_BRAND,
  authors: [{ name: SITE_AUTHOR_NAME }],
  creator: SITE_AUTHOR_NAME,
  metadataBase: siteMetadataBase(),
  icons: {
    icon: {
      url: "/favicon-v3.ico",
      type: "image/x-icon",
      sizes: "16x16 32x32 48x48 64x64 96x96",
    },
    shortcut: "/favicon-v3.ico",
    apple: {
      url: "/icons/apple-touch-icon.png",
      type: "image/png",
      sizes: "180x180",
    },
  },
  openGraph: {
    title: {
      default: HOME_TITLE,
      template: TITLE_TEMPLATE,
    },
    description: SITE_DESCRIPTION,
    url: absoluteUrl("/"),
    siteName: SITE_BRAND,
    type: "website",
    locale: "en_US",
    images: [SHARED_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: {
      default: HOME_TITLE,
      template: TITLE_TEMPLATE,
    },
    description: SITE_DESCRIPTION,
    images: [SHARED_SOCIAL_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${luxuryType} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <JsonLdScript data={buildSiteJsonLd()} />
        <Providers>{children}</Providers>
        <SpeedInsights />
      </body>
    </html>
  );
}
