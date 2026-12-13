import Link from "next/link";
import { crumbsForPath } from "@/lib/navigation/wayfinding";

/** Trail for a nested route. Hidden on the hub and on workspace roots. */
export default function Breadcrumbs({ pathname }: { pathname: string }) {
  const crumbs = crumbsForPath(pathname);
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-lacuna-blue">
        {crumbs.map((crumb, index) => (
          <li
            key={`${crumb.href}-${crumb.label}`}
            className="flex items-center gap-1.5"
          >
            {index > 0
              ? (
                <span aria-hidden="true" className="text-lacuna-blue/40">
                  /
                </span>
              )
              : null}
            {crumb.current
              ? (
                <span
                  aria-current="page"
                  className="font-medium text-lacuna-plum"
                >
                  {crumb.label}
                </span>
              )
              : (
                <Link
                  href={crumb.href}
                  className="underline-offset-2 hover:text-lacuna-plum hover:underline"
                >
                  {crumb.label}
                </Link>
              )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
