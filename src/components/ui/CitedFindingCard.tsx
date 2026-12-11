import type { ReactNode } from "react";

export interface CitedFindingRow {
  id: string;
  label: string;
  /** Source type, shown beside the label. */
  source?: string;
  /** Short cited figure, right-aligned. */
  value?: string;
  /** Line under the figure, such as a survey citation. */
  citation?: string;
  href?: string;
  hrefLabel?: string;
  /** Longer statement under the label, when there is no short figure. */
  detail?: string;
}

interface CitedFindingCardProps {
  title?: string;
  badge?: string;
  note?: string;
  rows: readonly CitedFindingRow[];
  footer?: ReactNode;
}

/**
 * One subject, a status, and cited rows.
 * Short figures sit on the right. Longer statements stay under the label.
 */
export default function CitedFindingCard({
  title,
  badge,
  note,
  rows,
  footer,
}: CitedFindingCardProps) {
  return (
    <div className="rounded-lg border border-lacuna-lavender/35 bg-lacuna-lavender/10 px-4 py-3 text-xs text-lacuna-blue">
      {title || badge
        ? (
          <div className="flex flex-wrap items-center gap-2">
            {title
              ? <p className="font-medium text-lacuna-plum">{title}</p>
              : null}
            {badge
              ? (
                <span className="rounded-full border border-lacuna-lavender/40 bg-white px-2 py-0.5 text-[10px] font-medium text-lacuna-plum">
                  {badge}
                </span>
              )
              : null}
          </div>
        )
        : null}
      {note ? <p className="mt-1 text-lacuna-blue/70">{note}</p> : null}
      <ul className="mt-2 space-y-1.5">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex items-start justify-between gap-3 rounded border border-lacuna-lavender/25 bg-white/70 px-2 py-1"
          >
            <span>
              {row.label}
              {row.source
                ? (
                  <span className="text-lacuna-blue/60">
                    {" "}({row.source})
                  </span>
                )
                : null}
              {row.detail
                ? (
                  <span className="mt-1 block leading-relaxed">
                    {row.detail}
                  </span>
                )
                : null}
            </span>
            {row.value || row.citation || row.href
              ? (
                <span className="shrink-0 text-right">
                  {row.value
                    ? (
                      <span className="font-semibold text-lacuna-plum">
                        {row.value}
                      </span>
                    )
                    : null}
                  {row.citation
                    ? (
                      <span className="block text-[10px] text-lacuna-blue/70">
                        {row.citation}
                      </span>
                    )
                    : null}
                  {row.href
                    ? (
                      <a
                        href={row.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 block text-[10px] font-medium text-sky-800 underline underline-offset-2"
                      >
                        {row.hrefLabel ?? "Source →"}
                      </a>
                    )
                    : null}
                </span>
              )
              : null}
          </li>
        ))}
      </ul>
      {footer}
    </div>
  );
}
