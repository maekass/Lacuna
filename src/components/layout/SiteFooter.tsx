import Link from "next/link";
import ExternalLink from "@/components/ui/ExternalLink";
import { QRCodeSVG } from "qrcode.react";
import H20SignatoryNote from "@/components/H20SignatoryNote";
import ReadingTools from "@/components/layout/ReadingTools";
import { WORKSPACES } from "@/lib/navigation/workspaces";
import { SITE_ATTRIBUTION } from "@/lib/site";

const DEFAULT_MOBILE_APP_URL = "https://lacuna-maekass.vercel.app";

function getMobileAppUrl(): string | null {
  const configuredUrl = process.env.NEXT_PUBLIC_MOBILE_APP_URL;
  const candidate = configuredUrl === undefined
    ? DEFAULT_MOBILE_APP_URL
    : configuredUrl;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

export default function SiteFooter() {
  const mobileAppUrl = getMobileAppUrl();

  return (
    <div className="mt-20 border-t border-border pt-8">
      <div className="flex flex-col gap-8">
        {mobileAppUrl
          ? (
            <div className="no-print rounded-xl border border-border bg-white/70 p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
                <div className="flex-1">
                  <h2 className="text-sm font-semibold tracking-tight text-lacuna-plum">
                    Open Lacuna on your phone
                  </h2>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-lacuna-blue/80">
                    Scan the code or open the link to browse the diligence stack
                    wherever you are.
                  </p>
                  <ExternalLink
                    href={mobileAppUrl}
                    className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-lacuna-plum transition-colors hover:text-lacuna-blue touch-target-inline"
                  >
                    Open Lacuna
                  </ExternalLink>
                </div>
                <div className="shrink-0 self-start rounded-xl border border-border bg-card p-2.5 sm:self-center">
                  <QRCodeSVG
                    value={mobileAppUrl}
                    size={112}
                    bgColor="#ffffff"
                    fgColor="#5d4e6d"
                    level="M"
                    role="img"
                    aria-label="QR code to open Lacuna on your phone"
                  />
                </div>
              </div>
            </div>
          )
          : null}

        <nav aria-label="Workspaces" className="no-print">
          <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm md:justify-start">
            <li>
              <Link
                href="/"
                className="touch-target-inline font-medium text-lacuna-plum hover:text-lacuna-blue"
              >
                Home
              </Link>
            </li>
            {WORKSPACES.map((workspace) => (
              <li key={workspace.slug}>
                <Link
                  href={workspace.href}
                  className="touch-target-inline text-lacuna-blue hover:text-lacuna-plum"
                >
                  {workspace.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <ReadingTools />

        <div className="no-print flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 lacuna-gradient rounded flex items-center justify-center">
              <span className="font-display text-sm font-semibold leading-none text-white">
                L
              </span>
            </div>
            <span className="font-script text-2xl leading-none text-lacuna-plum">
              Lacuna
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-lacuna-blue">
            <ExternalLink
              href="https://github.com/maekass/Lacuna"
              className="hover:text-lacuna-plum transition-colors touch-target-inline"
            >
              GitHub
            </ExternalLink>
            <ExternalLink
              href="https://github.com/maekass/Lacuna/blob/main/LICENSE"
              className="hover:text-lacuna-plum transition-colors touch-target-inline"
            >
              License (BUSL 1.1)
            </ExternalLink>
            <ExternalLink
              href="https://github.com/maekass/Lacuna/tree/main/docs"
              className="hover:text-lacuna-plum transition-colors touch-target-inline"
            >
              Methodology
            </ExternalLink>
          </div>
        </div>

        <div className="text-xs text-lacuna-blue/60 text-center leading-relaxed max-w-3xl mx-auto">
          <p>
            © 2026 Lacuna · Made with care for women&apos;s health research ·
            BUSL 1.1 · Open source
          </p>
          <p className="mt-1">{SITE_ATTRIBUTION}</p>
          <p className="mt-1">
            Deal rows are cited to SEC filings, company disclosures, and
            investor relations. Trial search is separate. A research file for
            women&apos;s health M&amp;A. A missing price stays missing. Not
            investment advice, and not a substitute for a paid deal-intelligence
            product.
          </p>
          <H20SignatoryNote className="mt-1" />
        </div>
      </div>
    </div>
  );
}
