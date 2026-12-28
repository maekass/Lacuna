import { Compass, Microscope, ShieldCheck, TrendingUp } from "lucide-react";

export type HomeDestinationRank = "research" | "secondary";

export interface HomeDestination {
  verb: string;
  label: string;
  href: `/${string}`;
  line: string;
  rank: HomeDestinationRank;
  icon?: typeof Compass;
}

/**
 * Homepage destinations. Chrome keeps workspace labels; Home uses the
 * design-note verbs for the four research paths.
 */
export const HOME_DESTINATIONS: readonly HomeDestination[] = [
  {
    verb: "Explore",
    label: "Deals",
    href: "/deals",
    line:
      "Companies, sectors, and acquisitions in the medicine and biotech file.",
    rank: "research",
    icon: Compass,
  },
  {
    verb: "Investigate",
    label: "Research",
    href: "/research",
    line: "Clinical evidence, trials, and the empowerment crosswalk.",
    rank: "research",
    icon: Microscope,
  },
  {
    verb: "Analyze",
    label: "Intelligence",
    href: "/intelligence",
    line: "Reimbursement questions, acquirer-profile overlap, and export.",
    rank: "research",
    icon: TrendingUp,
  },
  {
    verb: "Validate",
    label: "Methods",
    href: "/methods",
    line: "How a row enters the file, and what stays withheld.",
    rank: "research",
    icon: ShieldCheck,
  },
  {
    verb: "Consumer health",
    label: "Consumer health",
    href: "/consumer",
    line: "Wearables and wellness, kept as their own workspace.",
    rank: "secondary",
  },
  {
    verb: "Payer operations",
    label: "Payer operations",
    href: "/payer-ops",
    line: "Coding review and prior-authorization benchmarks.",
    rank: "secondary",
  },
];

export const HOME_RESEARCH_PATHS = HOME_DESTINATIONS.filter((item) =>
  item.rank === "research"
);

export const HOME_SECONDARY_PATHS = HOME_DESTINATIONS.filter((item) =>
  item.rank === "secondary"
);

export type HubLayout = "ledger" | "desk";

/** `/?view=desk` opens the workspace-desk layout. Any other value stays ledger. */
export function hubLayoutFromView(
  view: string | string[] | undefined,
): HubLayout {
  const value = Array.isArray(view) ? view[0] : view;
  return value === "desk" ? "desk" : "ledger";
}
