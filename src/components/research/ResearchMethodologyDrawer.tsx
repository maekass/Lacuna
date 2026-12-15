"use client";

import type { ReactNode } from "react";
import { useId, useState } from "react";

export function ResearchMethodologyDrawer({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="mb-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-medium text-lacuna-plum hover:bg-lacuna-lavender/10"
        aria-expanded={open}
        aria-controls={panelId}
      >
        <span
          className="flex h-4 w-4 items-center justify-center rounded-full border border-lacuna-lavender/60 text-2xs"
          aria-hidden
        >
          ?
        </span>
        {title}
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="mt-2 rounded-xl border border-border bg-lacuna-surface-muted/50 px-4 py-3 text-xs leading-relaxed text-lacuna-blue"
      >
        {children}
      </div>
    </div>
  );
}
