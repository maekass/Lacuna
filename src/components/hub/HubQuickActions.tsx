import Link from "next/link";
import {
  ChevronRight,
  Compass,
  HeartPulse,
  Microscope,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
} from "lucide-react";

const ACTIONS = [
  {
    title: "Deals",
    href: "/deals",
    line:
      "Medicine and biotech transactions, the network, and announcement years.",
    icon: Compass,
  },
  {
    title: "Research",
    href: "/research",
    line: "Cited evidence, HEART diligence, and the empowerment crosswalk.",
    icon: Microscope,
  },
  {
    title: "Intelligence",
    href: "/intelligence",
    line: "Reimbursement questions and the precision watchlist.",
    icon: TrendingUp,
  },
  {
    title: "Methods",
    href: "/methods",
    line: "How the file is counted, and what stays withheld.",
    icon: ShieldCheck,
  },
  {
    title: "Consumer health",
    href: "/consumer",
    line: "Wearables and wellness, kept as their own workspace.",
    icon: HeartPulse,
  },
  {
    title: "Payer operations",
    href: "/payer-ops",
    line: "Coding review and prior-authorization benchmarks.",
    icon: Stethoscope,
  },
] as const;

/**
 * One list of workspaces. Same destinations as the old path cards,
 * read as a directory instead of six separate panels.
 */
export default function HubQuickActions() {
  return (
    <section aria-labelledby="hub-next-reads">
      <h2
        id="hub-next-reads"
        className="text-2xl font-semibold text-lacuna-plum"
      >
        Where to read next
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-lacuna-blue">
        Six workspaces. Each one is a slice of the same curated file.
      </p>
      <ul className="mt-4 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
        {ACTIONS.map((action) => (
          <li key={action.href} className="bg-background">
            <Link
              href={action.href}
              className="flex min-h-11 items-center gap-3 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
            >
              <action.icon
                aria-hidden="true"
                className="size-4 shrink-0 text-lacuna-plum"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">
                  {action.title}
                </span>
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  {action.line}
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="ml-auto size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
