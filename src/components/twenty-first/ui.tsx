import type { ReactNode } from "react";
import {
  TWENTY_FIRST,
  twentyFirstCategoryHref,
  type TwentyFirstSurface,
} from "@/components/twenty-first/registry";

export function Tf(
  { id, label, children, className }: {
    id: string;
    label: string;
    children: ReactNode;
    className?: string;
  },
) {
  return (
    <div data-tf={id} aria-label={label} className={className}>
      {children}
    </div>
  );
}

export function PatternSources({ surface }: { surface: TwentyFirstSurface }) {
  const rows = TWENTY_FIRST.filter((row) => row.surface === surface);
  return (
    <details className="mt-4 text-xs text-muted-foreground">
      <summary className="cursor-pointer text-foreground">
        {`21st.dev patterns on this page (${rows.length})`}
      </summary>
      <ul className="mt-2 space-y-1">
        {rows.map((row) => (
          <li key={row.id}>
            <a
              href={twentyFirstCategoryHref(row.category)}
              className="underline underline-offset-2"
              target="_blank"
              rel="noreferrer"
            >
              {row.name}
            </a>
            {` · ${row.author}`}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function pageSlice<T>(
  rows: readonly T[],
  page: number,
  size: number,
): { page: number; pages: number; slice: readonly T[]; total: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const safe = Math.min(Math.max(page, 0), pages - 1);
  return {
    page: safe,
    pages,
    slice: rows.slice(safe * size, safe * size + size),
    total: rows.length,
  };
}

export const panelClass =
  "rounded-xl border border-border bg-card p-4 text-card-foreground";
