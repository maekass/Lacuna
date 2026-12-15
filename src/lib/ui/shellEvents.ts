/** Opens the command palette. Ignored during server render. */
export const OPEN_SEARCH_EVENT = "lacuna:open-search";

/** Opens the keyboard-shortcut panel. Ignored during server render. */
export const OPEN_SHORTCUTS_EVENT = "lacuna:open-shortcuts";

function dispatch(name: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(name));
}

/** Ask the shell to open search. */
export function openSearch(): void {
  dispatch(OPEN_SEARCH_EVENT);
}

/** Ask the shell to open the shortcut panel. */
export function openShortcuts(): void {
  dispatch(OPEN_SHORTCUTS_EVENT);
}
