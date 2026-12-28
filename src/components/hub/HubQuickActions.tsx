import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  HOME_RESEARCH_PATHS,
  HOME_SECONDARY_PATHS,
} from "@/lib/navigation/homeDestinations";

/**
 * Four research paths, then consumer health and payer operations as
 * secondary text links. Same destinations as the workspace catalog.
 */
export default function HubQuickActions() {
  return (
    <section aria-labelledby="hub-research-paths">
      <h2
        id="hub-research-paths"
        className="text-2xl font-semibold text-lacuna-plum"
      >
        Research paths
      </h2>
      <ul className="mt-4 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
        {HOME_RESEARCH_PATHS.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.href} className="bg-background">
              <Link
                href={action.href}
                aria-label={`${action.verb}, ${action.label}`}
                className="flex min-h-11 items-center gap-3 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
              >
                {Icon
                  ? (
                    <Icon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-lacuna-plum"
                    />
                  )
                  : null}
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">
                    {action.verb}
                  </span>
                  <span className="block text-xs text-lacuna-blue">
                    {action.label}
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
          );
        })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {HOME_SECONDARY_PATHS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="text-lacuna-plum underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {item.label}
          </Link>
        ))}
      </p>
    </section>
  );
}
