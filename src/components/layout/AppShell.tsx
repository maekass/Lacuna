"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import AmbientDepth from "@/components/layout/AmbientDepth";
import BackToTop from "@/components/layout/BackToTop";
import GlobalProvenanceBar from "@/components/layout/GlobalProvenanceBar";
import SectionNav from "@/components/layout/SectionNav";
import SiteFooter from "@/components/layout/SiteFooter";
import { CommandPaletteProvider } from "@/components/layout/CommandPalette";
import type { CommandDealRef } from "@/lib/ui/commandPalette";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import WorkspaceNav from "@/components/layout/WorkspaceNav";
import KeyboardShortcuts from "@/components/KeyboardShortcuts";
import { ProvenanceProvider } from "@/lib/provenance/ProvenanceContext";
import { HOME_ORIENTATION } from "@/lib/navigation/wayfinding";
import { sectionsForPath, workspaceForPath } from "@/lib/navigation/workspaces";

interface AppShellProps {
  children: ReactNode;
  deals: readonly CommandDealRef[];
  /** Curated-file honesty line from one census. Already formatted. */
  provenanceLine: string;
}

export default function AppShell(
  { children, deals, provenanceLine }: AppShellProps,
) {
  const pathname = usePathname();
  const workspace = workspaceForPath(pathname);
  const sections = sectionsForPath(pathname);
  const orientation = workspace ??
    (pathname === "/" ? HOME_ORIENTATION : undefined);
  const mainRef = useRef<HTMLElement | null>(null);
  const pathRef = useRef(pathname);

  function assignMain(node: HTMLElement | null) {
    mainRef.current = node;
    if (node) node.tabIndex = -1;
  }

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    const hashed = hash ? document.getElementById(hash) : null;
    if (hashed && !hashed.hasAttribute("tabindex")) {
      hashed.setAttribute("tabindex", "-1");
    }

    if (pathRef.current === pathname) {
      hashed?.focus({ preventScroll: true });
      return;
    }
    pathRef.current = pathname;

    const main = mainRef.current;
    const heading = main?.querySelector("h1");
    const target = hashed ??
      (heading instanceof HTMLElement ? heading : main);
    if (target && !target.hasAttribute("tabindex")) {
      target.setAttribute("tabindex", "-1");
    }
    target?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <ProvenanceProvider globalBarActive>
      <CommandPaletteProvider deals={deals}>
        <div className="app-canvas relative min-h-screen bg-gradient-to-br from-lacuna-pink/15 via-background to-lacuna-lavender/20">
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>
          <a href="#site-footer" className="skip-link">
            Skip to footer
          </a>

          <AmbientDepth />

          <div className="relative z-10">
            <div className="no-print">
              <GlobalProvenanceBar line={provenanceLine} />
            </div>

            <header className="no-print sticky top-0 z-50 border-b border-border glass-layer shadow-[0_4px_24px_-12px_rgba(93,78,109,0.22)]">
              <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <Link
                    href="/"
                    aria-label="Lacuna home"
                    className="group flex shrink-0 items-center gap-2 sm:gap-3"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg lacuna-gradient transition-transform group-active:scale-105">
                      <span className="font-display text-xl font-semibold leading-none text-white">
                        L
                      </span>
                    </div>
                    <div>
                      <p className="font-script text-[1.85rem] leading-none text-lacuna-plum">
                        Lacuna
                      </p>
                      <p className="lacuna-kicker mt-1 text-[10px] text-lacuna-blue">
                        Women&apos;s Health M&amp;A
                      </p>
                    </div>
                  </Link>
                  <WorkspaceNav />
                </div>
              </div>
            </header>

            {orientation
              ? (
                <div className="no-print border-b border-lacuna-lavender/20 glass-layer-tint">
                  <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
                    <div className="flex items-start gap-3">
                      <span className="lacuna-kicker shrink-0 pt-0.5 text-[10px] text-lacuna-plum/70">
                        You are here
                      </span>
                      <p className="max-w-4xl text-sm leading-relaxed text-lacuna-blue/80">
                        <span className="font-medium text-lacuna-plum">
                          {orientation.label}
                        </span>{" "}
                        — {orientation.description}
                      </p>
                    </div>
                  </div>
                </div>
              )
              : null}

            <main
              ref={assignMain}
              id="main-content"
              className="mx-auto max-w-7xl px-4 py-6 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6 sm:py-12"
            >
              <Breadcrumbs pathname={pathname} />
              {sections.length > 0
                ? (
                  <div className="page-frame grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[180px_minmax(0,1fr)]">
                    <SectionNav sections={sections} />
                    <div>{children}</div>
                  </div>
                )
                : children}
            </main>

            <footer
              id="site-footer"
              tabIndex={-1}
              aria-label="Site"
              className="mx-auto max-w-7xl px-4 outline-none sm:px-6"
            >
              <SiteFooter />
            </footer>

            <BackToTop />
            <KeyboardShortcuts />
          </div>
        </div>
      </CommandPaletteProvider>
    </ProvenanceProvider>
  );
}
