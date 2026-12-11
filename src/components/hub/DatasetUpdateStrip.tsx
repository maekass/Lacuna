"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

/**
 * One dataset note with a methods link. Hidden after dismiss for this view.
 */
export default function DatasetUpdateStrip(
  { label }: { label: string },
) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <div className="relative rounded-lg border border-border bg-background px-4 py-3">
      <p className="font-label text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        Dataset
      </p>
      <p className="mt-1 text-sm font-medium text-foreground">{label}</p>
      <Link
        href="/methods"
        className="mt-1 inline-block text-sm font-medium text-primary underline underline-offset-2"
      >
        Methods
      </Link>
      <button
        type="button"
        aria-label="Dismiss dataset note"
        className="absolute top-2 right-2 inline-flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        onClick={() => setOpen(false)}
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}
