import Link from "next/link";
import type { VerifiedDealLink } from "@/lib/deals/verifiedDealLinks";

export interface VerifiedDealDirectoryProps {
  links: readonly VerifiedDealLink[];
  heading: string;
  summary: string;
  id?: string;
  moreHref?: string;
  moreLabel?: string;
  /** Replaces the default empty sentence. The census is not involved. */
  emptyMessage?: string;
  /** Sit inside a parent panel. The parent owns the outer border. */
  embedded?: boolean;
}

/** Server-rendered table of verified dossier links. Charts stay separate. */
export default function VerifiedDealDirectory({
  links,
  heading,
  summary,
  id = "verified-transactions",
  moreHref,
  moreLabel,
  emptyMessage = "No verified transactions are in this workspace.",
  embedded = false,
}: VerifiedDealDirectoryProps) {
  return (
    <section id={id} className={embedded ? undefined : "mb-10"}>
      <h2
        className={embedded
          ? "text-base font-medium text-lacuna-plum"
          : "text-xl font-semibold text-lacuna-plum"}
      >
        {heading}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue">
        {summary}
      </p>
      {links.length === 0
        ? (
          <p className="mt-3 text-sm text-lacuna-blue/80">
            {emptyMessage}
          </p>
        )
        : (
          <div
            className={embedded
              ? "mt-4 overflow-x-auto"
              : "mt-4 overflow-x-auto rounded-xl border border-border bg-card"}
          >
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">{heading}</caption>
              <thead className="border-b border-border text-[11px] uppercase tracking-wide text-lacuna-plum/70">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Transaction
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Announced
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {links.map((link) => (
                  <tr
                    key={link.id}
                    className="relative border-b border-lacuna-lavender/20 last:border-0 hover:bg-lacuna-lavender/10"
                  >
                    <th
                      scope="row"
                      className="px-4 py-2 text-left font-normal"
                    >
                      <Link
                        href={link.href}
                        className="font-medium text-lacuna-plum underline underline-offset-2 after:absolute after:inset-0 after:content-[''] hover:text-lacuna-blue"
                      >
                        {link.title}
                      </Link>
                    </th>
                    <td className="whitespace-nowrap px-4 py-2 text-lacuna-blue">
                      <time dateTime={link.announcedDate}>
                        {link.announcedLabel}
                      </time>
                    </td>
                    <td className="px-4 py-2 text-lacuna-blue">
                      {link.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {moreHref && moreLabel
        ? (
          <p className="mt-3 text-sm">
            <Link
              href={moreHref}
              className="font-medium text-lacuna-plum underline underline-offset-2 hover:text-lacuna-blue"
            >
              {moreLabel}
            </Link>
          </p>
        )
        : null}
    </section>
  );
}
