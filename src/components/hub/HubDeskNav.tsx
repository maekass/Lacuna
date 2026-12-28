import Link from "next/link";
import {
  HOME_RESEARCH_PATHS,
  HOME_SECONDARY_PATHS,
} from "@/lib/navigation/homeDestinations";

/**
 * Workspace-desk rail. Every item is a route link. Home stays on this page;
 * the other items leave for the named workspace.
 */
export default function HubDeskNav() {
  return (
    <nav
      aria-label="Workspace desk"
      className="rounded-xl border border-border bg-background p-3 lg:sticky lg:top-28"
    >
      <p className="lacuna-kicker px-2 pb-2 text-2xs text-lacuna-plum/70">
        Desk
      </p>
      <ul className="grid gap-1">
        <li>
          <Link
            href="/?view=desk"
            aria-current="page"
            className="flex min-h-11 items-center rounded-lg bg-lacuna-lavender/25 px-3 py-2 text-sm font-medium text-lacuna-plum focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Home
          </Link>
        </li>
        {HOME_RESEARCH_PATHS.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-label={`${item.verb}, ${item.label}`}
              className="flex min-h-11 flex-col justify-center rounded-lg px-3 py-2 text-lacuna-blue hover:bg-lacuna-pink/10 hover:text-lacuna-plum focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="text-sm font-medium text-foreground">
                {item.verb}
              </span>
              <span className="text-xs text-muted-foreground">
                {item.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <ul className="mt-3 grid gap-1 border-t border-border pt-3">
        {HOME_SECONDARY_PATHS.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm text-lacuna-blue hover:bg-lacuna-pink/10 hover:text-lacuna-plum focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
