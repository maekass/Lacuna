interface GlobalProvenanceBarProps {
  /** Preformatted census line from the full curated file. */
  line: string;
}

/**
 * Honesty line for the curated verified file.
 * Workspace pages keep their own scoped counts beside this full-file line.
 */
export default function GlobalProvenanceBar(
  { line }: GlobalProvenanceBarProps,
) {
  return (
    <div
      role="note"
      aria-label={line}
      className="border-b border-amber-200/80 bg-amber-50/95 px-4 py-2 text-center text-xs font-medium text-amber-900"
    >
      {line}
    </div>
  );
}
