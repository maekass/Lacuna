"use client";

import {
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Search } from "lucide-react";
import {
  buildCommandItems,
  type CommandDealRef,
} from "@/lib/ui/commandPalette";
import { OPEN_SEARCH_EVENT } from "@/lib/ui/shellEvents";
import { CommandPaletteDialog } from "@/components/layout/CommandPaletteDialog";
import { CommandPaletteContext } from "@/components/layout/CommandPaletteState";

function rememberFocus(target: { current: HTMLElement | null }): void {
  const current = document.activeElement;
  if (current instanceof HTMLElement) target.current = current;
}

export function CommandPaletteProvider({
  deals,
  children,
}: {
  deals: readonly CommandDealRef[];
  children: ReactNode;
}) {
  const [open, setOpenState] = useState(false);
  const [query, setQueryState] = useState("");
  const [active, setActive] = useState(0);
  const openRef = useRef(false);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const skipRestoreRef = useRef(false);
  const items = useMemo(() => buildCommandItems(deals), [deals]);

  function setOpen(next: boolean) {
    if (next && !openRef.current) rememberFocus(restoreFocusRef);
    openRef.current = next;
    setOpenState(next);
    setQueryState("");
    setActive(0);
  }

  function markNavigating() {
    skipRestoreRef.current = true;
  }

  function consumeNavigation(): boolean {
    const skip = skipRestoreRef.current;
    skipRestoreRef.current = false;
    return skip;
  }

  function takeRestoreTarget(): HTMLElement | null {
    const target = restoreFocusRef.current;
    restoreFocusRef.current = null;
    return target;
  }

  function setQuery(next: string) {
    setQueryState(next);
    setActive(0);
  }

  const setOpenRef = useRef(setOpen);
  useEffect(() => {
    setOpenRef.current = setOpen;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpenRef.current(!openRef.current);
      }
    }
    function onOpenSearch() {
      setOpenRef.current(true);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpenSearch);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpenSearch);
    };
  }, []);

  return (
    <CommandPaletteContext.Provider
      value={{
        open,
        setOpen,
        query,
        setQuery,
        active,
        setActive,
        markNavigating,
        consumeNavigation,
        takeRestoreTarget,
      }}
    >
      {children}
      <CommandPaletteDialog items={items} />
    </CommandPaletteContext.Provider>
  );
}

export function CommandPaletteButton() {
  const palette = useContext(CommandPaletteContext);
  if (!palette) return null;

  return (
    <button
      type="button"
      onClick={() => palette.setOpen(true)}
      aria-label="Search Lacuna"
      aria-keyshortcuts="Control+K Meta+K"
      aria-haspopup="dialog"
      className="touch-target-inline inline-flex items-center gap-2 rounded-full border border-border bg-white/70 px-3 py-1.5 text-sm font-medium text-lacuna-plum transition-colors hover:bg-lacuna-lavender/20"
    >
      <Search className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="hidden sm:inline">Search</span>
      <kbd className="hidden rounded border border-border bg-lacuna-lavender/10 px-1.5 py-0.5 font-mono text-[10px] text-lacuna-plum sm:inline">
        Ctrl/⌘ K
      </kbd>
    </button>
  );
}
