"use client";

import { useState } from "react";
import Link from "next/link";
import { Tf } from "@/components/twenty-first/ui";
import {
  type TwentyFirstDealRow,
  WORKSPACE_ROUTES,
} from "@/lib/ui/twentyFirstFacts";

/** Deal table, page buttons, info cards, and workspace-link filter. */
export function DealResultList(
  { rows, page, pages, selectedId, onSelect, onPage }: {
    rows: readonly TwentyFirstDealRow[];
    page: number;
    pages: number;
    selectedId: string | null;
    onSelect: (id: string) => void;
    onPage: (page: number) => void;
  },
) {
  const [commandQuery, setCommandQuery] = useState("");
  const commands = WORKSPACE_ROUTES.filter((route) =>
    route.label.toLowerCase().includes(commandQuery.trim().toLowerCase())
  );
  return (
    <>
      <Tf id="data-table" label="Data Table">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="py-1">Transaction</th>
              <th className="py-1">Announced</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((deal) => (
              <tr
                key={deal.id}
                className={selectedId === deal.id ? "bg-muted" : undefined}
              >
                <td className="py-1">
                  <Link href={deal.href} className="text-primary underline">
                    {deal.title}
                  </Link>
                </td>
                <td className="py-1">{deal.announcedLabel}</td>
                <td className="py-1">
                  <button
                    type="button"
                    aria-pressed={selectedId === deal.id}
                    onClick={() => onSelect(deal.id)}
                  >
                    {selectedId === deal.id ? "Selected" : "Select"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">
          {selectedId ? `Selected ${selectedId}` : "Select a row to mark it."}
        </p>
      </Tf>
      <Tf
        id="table-pagination"
        label="Table Pagination"
        className="flex flex-wrap gap-2"
      >
        {Array.from({ length: pages }, (_, index) => (
          <button
            key={index}
            type="button"
            className="rounded-md border border-border px-2 py-1 text-sm"
            aria-current={index === page ? "page" : undefined}
            onClick={() => onPage(index)}
          >
            {index + 1}
          </button>
        ))}
      </Tf>
      <Tf
        id="info-cards-table"
        label="Info Cards Table"
        className="grid gap-2 sm:grid-cols-2"
      >
        {rows.map((deal) => (
          <Link
            key={deal.id}
            href={deal.href}
            className="rounded-lg border border-border p-3 text-sm"
          >
            <span className="block font-medium">{deal.targetName}</span>
            <span className="text-muted-foreground">
              {`${deal.acquirerName} · ${deal.announcedLabel}`}
            </span>
          </Link>
        ))}
      </Tf>
      <Tf id="command-menu" label="Command Menu">
        <label className="text-sm">
          Workspace links
          <input
            value={commandQuery}
            onChange={(event) => setCommandQuery(event.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
        <ul className="mt-2 text-sm">
          {commands.map((route) => (
            <li key={route.href}>
              <Link className="text-primary underline" href={route.href}>
                {route.label}
              </Link>
            </li>
          ))}
        </ul>
      </Tf>
    </>
  );
}
