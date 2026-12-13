import type { ReactNode } from "react";

/**
 * True for absolute web and mail links. Relative and script URLs are rejected
 * so a citation cannot navigate inside the app or run code.
 */
export function isSafeExternalHref(href: string): boolean {
  return href.startsWith("https://") ||
    href.startsWith("http://") ||
    href.startsWith("mailto:");
}

interface ExternalLinkProps {
  href: string;
  className?: string;
  title?: string;
  children: ReactNode;
}

/**
 * Source link that leaves Lacuna. Always sets a new tab, a safe rel, and a
 * screen-reader note. Unsafe hrefs render as text.
 */
export default function ExternalLink(
  { href, className, title, children }: ExternalLinkProps,
) {
  if (!isSafeExternalHref(href)) {
    return <span className={className}>{children}</span>;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      title={title}
    >
      {children}
      <span className="sr-only">{" (opens in a new tab)"}</span>
    </a>
  );
}
