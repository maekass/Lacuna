import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { pedigreeBadge, profileFitLabel } from "@/lib/watchlist/pedigreeBadge";
import { cn } from "@/lib/utils/cn";
import type { WatchlistCandidate } from "@/types/watchlist";

interface WatchlistCardProps {
  candidate: WatchlistCandidate;
  href?: string;
  onSelect?: () => void;
  selected?: boolean;
}

function CardFacts({ candidate }: { candidate: WatchlistCandidate }) {
  return (
    <>
      <p className="font-heading text-base leading-snug text-foreground">
        {candidate.name}
      </p>
      <p className="text-xs text-muted-foreground">{candidate.hqLocation}</p>
      <p className="line-clamp-2 text-sm leading-relaxed text-foreground">
        {candidate.oneLineWedge}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="secondary">{pedigreeBadge(candidate)}</Badge>
        <Badge variant="outline">{candidate.indication}</Badge>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {profileFitLabel(candidate.acquirerOverlap.matchedV11Acquirers)}
      </p>
    </>
  );
}

/** Collapsed row: name and HQ, wedge, one pedigree badge, one indication, profile line. */
export default function WatchlistCard({
  candidate,
  href,
  onSelect,
  selected = false,
}: WatchlistCardProps) {
  const shell = cn(
    "overflow-visible border-dashed shadow-none",
    selected && "ring-2 ring-ring",
  );
  const control =
    "flex w-full flex-col gap-2 px-(--card-spacing) text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const label = `Open ${candidate.name} note`;

  return (
    <Card className={shell}>
      {href
        ? (
          <Link href={href} className={control} aria-label={label}>
            <CardFacts candidate={candidate} />
          </Link>
        )
        : (
          <button
            type="button"
            className={control}
            aria-label={label}
            aria-pressed={selected}
            onClick={onSelect}
          >
            <CardFacts candidate={candidate} />
          </button>
        )}
    </Card>
  );
}
