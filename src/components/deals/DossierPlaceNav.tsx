import Link from "next/link";
import type { DossierPlace, DossierStep } from "@/lib/deals/dossierPlace";

function NeighborLink(
  { label, step }: { label: string; step: DossierStep },
) {
  return (
    <Link
      href={step.href}
      className="block rounded-xl border border-border px-3 py-2 text-sm text-lacuna-plum hover:bg-lacuna-lavender/20"
    >
      <span className="block text-[11px] font-medium uppercase tracking-wide text-lacuna-blue/70">
        {label}
      </span>
      <span className="mt-1 block font-medium">{step.title}</span>
      <span className="mt-0.5 block text-xs text-lacuna-blue">
        Announced {step.announcedLabel}
      </span>
    </Link>
  );
}

function NeighborEdge({ label }: { label: string }) {
  return (
    <p className="rounded-xl border border-dashed border-border px-3 py-2 text-sm text-lacuna-blue/80">
      {label}
    </p>
  );
}

/** Newer and older dossiers in the same workspace. No price is shown. */
export default function DossierPlaceNav({ place }: { place: DossierPlace }) {
  return (
    <nav
      aria-label="Adjacent records in this workspace"
      className="mb-8"
    >
      <p className="text-sm text-lacuna-blue">
        {place.position} of {place.total} in{" "}
        {place.scopeLabel}. Newest announcement is first.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {place.newer
          ? <NeighborLink label="Newer announcement" step={place.newer} />
          : <NeighborEdge label="No newer announcement in this workspace." />}
        {place.older
          ? <NeighborLink label="Older announcement" step={place.older} />
          : <NeighborEdge label="No older announcement in this workspace." />}
      </div>
      <p className="mt-3 text-sm">
        <Link
          href={place.listHref}
          className="font-medium text-lacuna-plum underline underline-offset-2 hover:text-lacuna-blue"
        >
          All records in this workspace
        </Link>
      </p>
    </nav>
  );
}
