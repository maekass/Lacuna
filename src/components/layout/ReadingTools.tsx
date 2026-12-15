"use client";

import { useCallback, useState } from "react";
import { openSearch, openShortcuts } from "@/lib/ui/shellEvents";

type CopyStatus = "idle" | "ok" | "err";

function copyMessage(status: CopyStatus): string {
  if (status === "ok") return "Page link copied.";
  if (status === "err") return "Could not copy the page link.";
  return "";
}

/** Actions that apply to whichever public page is open. */
export default function ReadingTools() {
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");

  const copyPage = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus("ok");
    } catch {
      setCopyStatus("err");
    }
    window.setTimeout(() => setCopyStatus("idle"), 2000);
  }, []);

  return (
    <div className="no-print flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-lacuna-blue">
      <button
        type="button"
        onClick={() => openSearch()}
        className="touch-target-inline font-medium text-lacuna-plum hover:text-lacuna-blue"
      >
        Search
      </button>
      <button
        type="button"
        onClick={() => openShortcuts()}
        className="touch-target-inline font-medium text-lacuna-plum hover:text-lacuna-blue"
      >
        Keyboard shortcuts
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="touch-target-inline font-medium text-lacuna-plum hover:text-lacuna-blue"
      >
        Print
      </button>
      <button
        type="button"
        onClick={() => void copyPage()}
        className="touch-target-inline font-medium text-lacuna-plum hover:text-lacuna-blue"
      >
        {copyStatus === "ok"
          ? "Copied"
          : copyStatus === "err"
          ? "Copy failed"
          : "Copy page link"}
      </button>
      <p className="sr-only" aria-live="polite">{copyMessage(copyStatus)}</p>
    </div>
  );
}
