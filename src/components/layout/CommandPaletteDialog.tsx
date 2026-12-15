"use client";

import { useContext, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import InsufficientDataEmpty from "@/components/ui/InsufficientDataEmpty";
import { type CommandItem, filterCommandItems } from "@/lib/ui/commandPalette";
import { CommandPaletteContext } from "@/components/layout/CommandPaletteState";

/** Keep a keyboard-chosen result inside the list without moving page focus. */
function revealActiveOption(list: HTMLElement, option: HTMLElement): void {
  const listRect = list.getBoundingClientRect();
  const optionRect = option.getBoundingClientRect();
  if (optionRect.top < listRect.top) {
    list.scrollTop -= listRect.top - optionRect.top;
  } else if (optionRect.bottom > listRect.bottom) {
    list.scrollTop += optionRect.bottom - listRect.bottom;
  }
}

export function CommandPaletteDialog(
  { items }: { items: readonly CommandItem[] },
) {
  const palette = useContext(CommandPaletteContext);
  const router = useRouter();
  const query = palette?.query ?? "";
  const active = palette?.active ?? 0;
  const open = palette?.open ?? false;
  const results = useMemo(
    () => filterCommandItems(items, query),
    [items, query],
  );
  const selected = results.length === 0
    ? 0
    : Math.min(active, results.length - 1);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const item = results[selected];
    const option = item
      ? document.getElementById(`command-item-${item.id}`)
      : null;
    if (!list || !(option instanceof HTMLElement)) return;
    revealActiveOption(list, option);
  }, [open, results, selected]);

  if (!palette) return null;
  const shell = palette;

  function go(item: CommandItem) {
    shell.markNavigating();
    shell.setOpen(false);
    router.push(item.href);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={palette.setOpen}
    >
      <DialogContent
        className="no-print max-w-xl gap-0 overflow-hidden p-0"
        onCloseAutoFocus={(event) => {
          if (shell.consumeNavigation()) {
            event.preventDefault();
            return;
          }
          const target = shell.takeRestoreTarget();
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Search Lacuna</DialogTitle>
          <DialogDescription>
            Jump to a workspace, section, or verified deal.
          </DialogDescription>
        </DialogHeader>
        <div className="border-b border-border px-4 py-3 pr-12">
          <label className="block">
            <span className="sr-only">
              Search workspaces and verified deals
            </span>
            <input
              autoFocus
              value={query}
              onChange={(event) => palette.setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  palette.setActive(
                    Math.min(selected + 1, Math.max(results.length - 1, 0)),
                  );
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  palette.setActive(Math.max(selected - 1, 0));
                } else if (event.key === "PageDown") {
                  event.preventDefault();
                  palette.setActive(
                    Math.min(selected + 5, Math.max(results.length - 1, 0)),
                  );
                } else if (event.key === "PageUp") {
                  event.preventDefault();
                  palette.setActive(Math.max(selected - 5, 0));
                } else if (event.key === "Enter" && results[selected]) {
                  event.preventDefault();
                  go(results[selected]);
                }
              }}
              placeholder="Search workspaces and verified deals"
              className="w-full bg-transparent text-sm text-lacuna-plum placeholder:text-lacuna-blue/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls="command-palette-results"
              autoComplete="off"
              spellCheck={false}
              aria-activedescendant={results[selected]
                ? `command-item-${results[selected].id}`
                : undefined}
            />
          </label>
        </div>
        <p className="sr-only" aria-live="polite">
          {open
            ? (query.trim()
              ? `${results.length} ${
                results.length === 1 ? "match" : "matches"
              }.`
              : "Workspaces listed.")
            : ""}
        </p>
        <p
          aria-hidden="true"
          className="border-b border-border px-4 py-2 text-xs text-lacuna-blue/80"
        >
          {query.trim()
            ? `${results.length} ${results.length === 1 ? "match" : "matches"}`
            : "Workspaces"}
        </p>
        <ul
          ref={listRef}
          id="command-palette-results"
          role="listbox"
          aria-label="Search results"
          className="max-h-80 overflow-y-auto p-2"
        >
          {results.length === 0
            ? (
              <li className="p-2">
                <InsufficientDataEmpty
                  title="No matches"
                  description="Nothing in the verified deals or workspaces matches that search."
                />
              </li>
            )
            : results.map((item, index) => (
              <li key={item.id} role="presentation">
                <button
                  id={`command-item-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={index === selected}
                  aria-posinset={index + 1}
                  aria-setsize={results.length}
                  onMouseEnter={() =>
                    palette.setActive(index)}
                  onClick={() =>
                    go(item)}
                  className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-left ${
                    index === selected
                      ? "bg-lacuna-lavender/25"
                      : "hover:bg-lacuna-pink/10"
                  }`}
                >
                  <span>
                    <span className="block text-sm font-medium text-lacuna-plum">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-lacuna-blue/75">
                      {item.detail}
                    </span>
                  </span>
                  <span className="lacuna-kicker shrink-0 pt-1 text-[10px] text-lacuna-blue/70">
                    {item.group}
                  </span>
                </button>
              </li>
            ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
