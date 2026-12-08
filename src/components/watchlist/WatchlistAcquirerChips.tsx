import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { dealsHrefForExactAcquirer } from "@/lib/watchlist/acquirerLink";

interface WatchlistAcquirerChipsProps {
  names: readonly string[];
  v11AcquirerNames: readonly string[];
}

/**
 * A chip links to Deals only when the name is an exact verified acquirer.
 * Every other name stays a plain tag.
 */
export default function WatchlistAcquirerChips({
  names,
  v11AcquirerNames,
}: WatchlistAcquirerChipsProps) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {names.map((name) => {
        const href = dealsHrefForExactAcquirer(name, v11AcquirerNames);
        return (
          <li key={name}>
            {href
              ? (
                <Badge asChild variant="outline">
                  <Link href={href}>{name}</Link>
                </Badge>
              )
              : <Badge variant="secondary">{name}</Badge>}
          </li>
        );
      })}
    </ul>
  );
}
