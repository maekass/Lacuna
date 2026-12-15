"use client";

import { createContext } from "react";

export interface CommandPaletteContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
  active: number;
  setActive: (active: number | ((current: number) => number)) => void;
  markNavigating: () => void;
  consumeNavigation: () => boolean;
  takeRestoreTarget: () => HTMLElement | null;
}

export const CommandPaletteContext = createContext<
  CommandPaletteContextValue | null
>(null);
