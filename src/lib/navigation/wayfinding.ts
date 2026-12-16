import { type Workspace, WORKSPACES } from "@/lib/navigation/workspaces";

/** A step in the breadcrumb trail. */
export interface Crumb {
  href: string;
  label: string;
  current?: boolean;
}

/** A public page that is not a workspace root. */
export interface DeepPage {
  href: string;
  label: string;
  detail: string;
  keywords: string;
}

/** How keys in a shortcut row relate. */
export type ShortcutJoin = "then" | "or";

/** One row in the keyboard-shortcut panel. */
export interface ShortcutRow {
  label: string;
  keys: readonly string[];
  join: ShortcutJoin;
}

/**
 * Nested public pages. Labels match each route's document title.
 * Search can reach them; they stay off the empty command-palette list.
 */
export const DEEP_PAGES: readonly DeepPage[] = [
  {
    href: "/methods/evals",
    label: "Model output checks",
    detail: "Methods",
    keywords: "evals judge similarity traces",
  },
  {
    href: "/methods/operations",
    label: "Operating picture of the verified file",
    detail: "Methods",
    keywords: "operations sql spreadsheet pilot queue brief",
  },
  {
    href: "/payer-ops/coding-review",
    label: "Coding judgment reviewer view",
    detail: "Payer Ops",
    keywords: "coding review recorded run",
  },
  {
    href: "/research/biotheranostics",
    label: "Biotheranostics evidence dossier",
    detail: "Research",
    keywords: "hologic breast cancer genomics dossier",
  },
  {
    href: "/research/evidence",
    label: "Evidence ask",
    detail: "Research",
    keywords: "evidence ask citations",
  },
  {
    href: "/research/health-economics",
    label: "Health economic evidence readiness",
    detail: "Research",
    keywords: "health economics heor readiness",
  },
  {
    href: "/research/oncology/claim-integrity",
    label: "Oncology claim-integrity monitor",
    detail: "Research",
    keywords: "oncology claim integrity",
  },
  {
    href: "/research/rnpv",
    label: "rNPV scenario sandbox",
    detail: "Research",
    keywords: "rnpv scenario sandbox",
  },
  {
    href: "/therapeutics/endometriosis",
    label: "Endometriosis therapeutics diagnostic",
    detail: "Therapeutics",
    keywords: "endometriosis therapeutics diagnostic",
  },
];

/** Letter pressed after G. Keys are lowercase. */
export const LETTER_SHORTCUTS: Readonly<Record<string, string>> = {
  h: "/",
  d: "/deals",
  r: "/research",
  m: "/methods",
  i: "/intelligence",
  c: "/consumer",
  p: "/payer-ops",
};

export const SHORTCUT_ROWS: readonly ShortcutRow[] = [
  {
    label: "Search deals and workspaces",
    keys: ["Ctrl K", "⌘K"],
    join: "or",
  },
  { label: "Open search while not typing", keys: ["/"], join: "then" },
  { label: "Print this page", keys: ["Ctrl P", "⌘P"], join: "or" },
  { label: "Toggle this panel", keys: ["?"], join: "then" },
  { label: "Go to Home", keys: ["G", "H"], join: "then" },
  { label: "Go to Deals", keys: ["G", "D"], join: "then" },
  { label: "Go to Research", keys: ["G", "R"], join: "then" },
  { label: "Go to Methods", keys: ["G", "M"], join: "then" },
  { label: "Go to Intelligence", keys: ["G", "I"], join: "then" },
  { label: "Go to Consumer health", keys: ["G", "C"], join: "then" },
  { label: "Go to Payer Ops", keys: ["G", "P"], join: "then" },
  { label: "Close panel", keys: ["Esc"], join: "then" },
];

const HOME_CRUMB: Crumb = { href: "/", label: "Home" };

/**
 * True when the event target is a field or an editable region.
 * Shortcuts must not fire there. Duck-typed so a non-element target is ignored.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (target === null || typeof target !== "object") return false;
  if (!("tagName" in target) || typeof target.tagName !== "string") {
    return false;
  }
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return "isContentEditable" in target && target.isContentEditable === true;
}

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function workspaceForNestedPath(path: string): Workspace | undefined {
  return WORKSPACES.find((workspace) =>
    path === workspace.href || path.startsWith(`${workspace.href}/`)
  );
}

function tailCrumbs(path: string): Crumb[] {
  if (path.startsWith("/deals/staging/")) {
    return [{
      href: path,
      label: "Staging deal dossier",
      current: true,
    }];
  }
  // Published dossiers render their own trail, including the target name.
  if (/^\/deals\/[^/]+$/.test(path)) return [];
  if (path === "/research/biotheranostics") return [];
  if (path === "/research/oncology/claim-integrity/new") {
    return [
      {
        href: "/research/oncology/claim-integrity",
        label: "Oncology claim-integrity monitor",
      },
      { href: path, label: "Record an oncology claim", current: true },
    ];
  }
  if (/^\/research\/oncology\/claim-integrity\/[^/]+$/.test(path)) {
    return [
      {
        href: "/research/oncology/claim-integrity",
        label: "Oncology claim-integrity monitor",
      },
      { href: path, label: "Oncology claim record", current: true },
    ];
  }
  const deep = DEEP_PAGES.find((page) => page.href === path);
  if (!deep) return [];
  return [{ href: deep.href, label: deep.label, current: true }];
}

/**
 * Breadcrumb trail for routes deeper than a workspace root.
 * The hub and workspace roots already show the "You are here" line.
 */
export function crumbsForPath(pathname: string): Crumb[] {
  const path = normalizePath(pathname);
  if (path === "/" || path === "") return [];

  const workspace = workspaceForNestedPath(path);
  if (workspace && path === workspace.href) return [];

  const tail = tailCrumbs(path);
  if (tail.length === 0) return [];
  if (!workspace) return [HOME_CRUMB, ...tail];
  return [
    HOME_CRUMB,
    { href: workspace.href, label: workspace.label },
    ...tail,
  ];
}

/** Copy for the orientation bar on the hub, where no workspace is active. */
export const HOME_ORIENTATION = {
  label: "Home",
  description:
    "A curated file of disclosed deals: medicine and biotech in one workspace, consumer health in another, with the source on each row.",
} as const;
