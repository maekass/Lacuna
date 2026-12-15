"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import {
  isTypingTarget,
  LETTER_SHORTCUTS,
  SHORTCUT_ROWS,
} from "@/lib/navigation/wayfinding";
import { OPEN_SHORTCUTS_EVENT, openSearch } from "@/lib/ui/shellEvents";

export default function KeyboardShortcuts() {
  const [open, setOpen] = useState(false);
  const [awaitingG, setAwaitingG] = useState(false);
  const router = useRouter();
  const reduceMotion = useReducedMotion() === true;
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const awaitingGRef = useRef(false);
  const openRef = useRef(open);
  const gTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    function disarmG() {
      if (gTimer.current) clearTimeout(gTimer.current);
      gTimer.current = undefined;
      if (!awaitingGRef.current) return;
      awaitingGRef.current = false;
      setAwaitingG(false);
    }

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (isTypingTarget(event.target)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === "Escape") {
        setOpen(false);
        disarmG();
        return;
      }

      if (event.key === "?") {
        setOpen((value) => !value);
        disarmG();
        return;
      }

      if (event.key === "/" && !openRef.current) {
        event.preventDefault();
        disarmG();
        openSearch();
        return;
      }

      if (openRef.current) return;

      if (awaitingGRef.current) {
        disarmG();
        const dest = LETTER_SHORTCUTS[event.key.toLowerCase()];
        if (dest) router.push(dest);
        return;
      }

      if (event.key.toLowerCase() === "g") {
        awaitingGRef.current = true;
        setAwaitingG(true);
        gTimer.current = setTimeout(() => {
          awaitingGRef.current = false;
          setAwaitingG(false);
        }, 1500);
      }
    }

    function onOpenShortcuts() {
      setOpen(true);
      disarmG();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_SHORTCUTS_EVENT, onOpenShortcuts);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_SHORTCUTS_EVENT, onOpenShortcuts);
      if (gTimer.current) clearTimeout(gTimer.current);
    };
  }, [router]);

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const closeButton = dialogRef.current?.querySelector("button");
    if (closeButton instanceof HTMLElement) closeButton.focus();
    return () => {
      returnFocus.current?.focus();
    };
  }, [open]);

  function trapTab(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      "button, a[href], input, select, textarea",
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const motionProps = reduceMotion
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 1 } }
    : {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
    };

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {awaitingG ? "G pressed. Press a letter to navigate." : ""}
      </div>

      {awaitingG && (
        <div
          aria-hidden="true"
          className="fixed bottom-4 left-1/2 z-[150] -translate-x-1/2 rounded-full bg-lacuna-plum/90 px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-lg"
        >
          G — press a letter to navigate
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            {...motionProps}
            className="no-print fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <motion.div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="keyboard-shortcuts-title"
              initial={reduceMotion ? false : { scale: 0.93, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduceMotion ? { opacity: 1 } : { scale: 0.93, opacity: 0 }}
              transition={reduceMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 400, damping: 30 }}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={trapTab}
              className="w-full max-w-sm rounded-xl border border-border bg-white p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2
                  id="keyboard-shortcuts-title"
                  className="text-base font-semibold text-lacuna-plum"
                >
                  Keyboard shortcuts
                </h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-xl p-1 text-lacuna-blue transition-colors hover:bg-lacuna-pink/10"
                  aria-label="Close shortcuts panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ul className="space-y-2.5">
                {SHORTCUT_ROWS.map((row) => (
                  <li
                    key={row.label}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm text-lacuna-blue">
                      {row.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {row.keys.map((key, index) => (
                        <span key={key} className="flex items-center gap-1">
                          <kbd className="rounded-md border border-border bg-lacuna-lavender/10 px-2 py-0.5 font-mono text-xs text-lacuna-plum">
                            {key}
                          </kbd>
                          {index < row.keys.length - 1 && (
                            <span className="text-xs text-lacuna-blue/40">
                              {row.join}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>

              <p className="mt-4 text-xs text-lacuna-blue/50">
                Press <kbd className="font-mono">?</kbd>{" "}
                anywhere to open this panel.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
