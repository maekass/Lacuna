export interface SectionLink {
  id: string;
  label: string;
}

export interface Workspace {
  slug: string;
  href: `/${string}`;
  label: string;
  description: string;
  tags: string[];
  sections: SectionLink[];
}

export const WORKSPACES: Workspace[] = [
  {
    slug: "deals",
    href: "/deals",
    label: "Deals",
    description:
      "Network graph, deal flow, deals by sector, valuation matrix, and acquirer landscape.",
    tags: ["network", "valuation", "acquirers"],
    sections: [
      { id: "verified-transactions", label: "Transactions" },
      { id: "data-coverage", label: "Coverage" },
      { id: "data-pipelines", label: "Pipelines" },
      { id: "network", label: "Network" },
      { id: "analytics", label: "Activity" },
      { id: "sector-deals", label: "By sector" },
      { id: "matrix", label: "Matrix" },
    ],
  },
  {
    slug: "research",
    href: "/research",
    label: "Research",
    description:
      "Clinical trials, evidence maturity, genomics, health equity, and patient empowerment baselines.",
    tags: ["clinical trials", "evidence", "empowerment", "rnpv"],
    sections: [
      { id: "rnpv-sandbox", label: "rNPV" },
      { id: "burden-capital-gap", label: "Gap" },
      { id: "womens-health-exits", label: "Exits" },
      { id: "patient-empowerment", label: "Empowerment" },
      { id: "clinical-trials", label: "Trials" },
      { id: "evidence-maturity", label: "Evidence" },
      { id: "market-context", label: "After market" },
      { id: "variant-callsets", label: "Genetics" },
      { id: "health-equity", label: "Markers" },
      { id: "pediatric-keyword-match", label: "Pediatric keywords" },
      { id: "heart-diligence", label: "HEART" },
      { id: "impact-assessment", label: "Impact" },
    ],
  },
  {
    slug: "intelligence",
    href: "/intelligence",
    label: "Intelligence",
    description:
      "Reimbursement questions, historical acquirer-profile overlap, dataset export, and an isolated precision watchlist. Transactions are listed in Deals.",
    tags: ["reimbursement", "overlap", "export", "watchlist"],
    sections: [
      { id: "reimbursement-intelligence", label: "Reimbursement" },
      { id: "acquirer-prediction", label: "Overlap" },
      { id: "export", label: "Export" },
    ],
  },
  {
    slug: "methods",
    href: "/methods",
    label: "Methods",
    description:
      "How a row enters the file, record quality, sector counts, and announcement timing.",
    tags: ["quality", "coverage", "timing"],
    sections: [
      { id: "file-rules", label: "Entry" },
      { id: "data-quality", label: "Quality" },
      { id: "observed-patterns", label: "Sectors" },
      { id: "temporal", label: "Timeline" },
    ],
  },
  {
    slug: "consumer",
    href: "/consumer",
    label: "Consumer health",
    description:
      "Wearables, wellness apps, and consumer digital health M&A — separate from medicine & biotech.",
    tags: ["wearables", "wellness", "digital health"],
    sections: [
      { id: "coverage", label: "Coverage" },
      { id: "transactions", label: "Transactions" },
      { id: "network", label: "Network" },
      { id: "activity", label: "Activity" },
      { id: "matrix", label: "Matrix" },
    ],
  },
  {
    slug: "payer-ops",
    href: "/payer-ops",
    label: "Payer Ops",
    description:
      "Prior-auth friction, claims ops waste, and VC investment signals for payer-aligned women's health deals.",
    tags: ["prior auth", "claims ops", "payer VC"],
    sections: [
      { id: "vc-signals", label: "VC signals" },
      { id: "problem", label: "Problem" },
      { id: "simulator", label: "Simulator" },
      { id: "triage", label: "Queues" },
      { id: "solution", label: "Solution" },
      { id: "governance", label: "Governance" },
      { id: "heart-diligence", label: "HEART" },
    ],
  },
];

/**
 * Duplicate section ids keep the bookmark destinations used before the
 * workspace list was reordered. Navigation order must not retarget them.
 */
const LEGACY_HASH_PREFERRED: Readonly<Record<string, string>> = {
  network: "/deals#network",
  matrix: "/deals#matrix",
  "heart-diligence": "/research#heart-diligence",
};

/** Legacy monolith hash → workspace route (for bookmarks). */
export const LEGACY_HASH_REDIRECTS: Record<string, string> = {
  ...Object.fromEntries(
    WORKSPACES.flatMap((ws) =>
      ws.sections.map((s) => [s.id, `${ws.href}#${s.id}`] as const)
    ),
  ),
  ...LEGACY_HASH_PREFERRED,
};

export function workspaceForPath(pathname: string): Workspace | undefined {
  const slug = pathname.replace(/^\//, "").split("/")[0];
  if (!slug) return undefined;
  return WORKSPACES.find((w) => w.slug === slug);
}

function pathWithoutTrailingSlash(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/**
 * In-page section links for a workspace root.
 * Nested routes such as `/methods/evals` do not share those anchors.
 * Nested routes such as `/deals/[id]` stay in the workspace but do not share
 * those anchors, so they get no section menu.
 */
export function sectionsForPath(pathname: string): SectionLink[] {
  const workspace = workspaceForPath(pathname);
  if (!workspace) return [];
  if (pathWithoutTrailingSlash(pathname) !== workspace.href) return [];
  return workspace.sections;
}
