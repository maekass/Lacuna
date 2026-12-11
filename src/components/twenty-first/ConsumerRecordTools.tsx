"use client";

import Link from "next/link";
import { panelClass, PatternSources, Tf } from "@/components/twenty-first/ui";
import { useTwentyFirstFacts } from "@/components/twenty-first/useTwentyFirstFacts";
import {
  type TwentyFirstFacts,
  WORKSPACE_ROUTES,
} from "@/lib/ui/twentyFirstFacts";

export function ConsumerRecordToolsView(
  { facts }: { facts: TwentyFirstFacts },
) {
  const years = [...facts.yearRows].sort((a, b) =>
    a.label.localeCompare(b.label)
  );
  return (
    <section
      className={`${panelClass} mb-10 space-y-3`}
      aria-label="Consumer health record"
    >
      <h2 className="text-lg font-semibold">{facts.populationLabel}</h2>
      <Tf id="reshaped-badge" label="Reshaped Badge">
        <span className="rounded-md border border-border px-2 py-1 text-xs">
          {facts.populationLabel}
        </span>
      </Tf>
      <Tf id="glass-badge" label="Glass Badge">
        <span className="rounded-full border border-border bg-background/80 px-2 py-1 text-xs">
          {`${facts.dealCount} verified deals`}
        </span>
      </Tf>
      <Tf
        id="bottom-nav"
        label="Bottom Nav Bar"
        className="flex flex-wrap gap-3 text-sm"
      >
        <Link href="/consumer" className="text-primary underline">
          Consumer
        </Link>
        <Link href="/deals" className="text-primary underline">
          Medicine and biotech deals
        </Link>
        <Link href="/" className="text-primary underline">Hub</Link>
      </Tf>
      <Tf id="menu" label="Menu">
        <ul className="text-sm">
          {WORKSPACE_ROUTES.map((route) => (
            <li key={route.href}>
              <Link className="text-primary underline" href={route.href}>
                {route.label}
              </Link>
            </li>
          ))}
        </ul>
      </Tf>
      <Tf id="animated-table" label="Animated Table">
        <table className="w-full text-sm">
          <tbody>
            {years.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tf>
      <Tf id="heroui-table" label="HeroUI Table">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-left">Sector</th>
              <th className="text-left">Companies</th>
            </tr>
          </thead>
          <tbody>
            {facts.sectorRows.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tf>
      <Tf id="invoice-empty" label="Invoice Empty State">
        <p className="text-sm text-muted-foreground">
          {facts.dealCount === 0
            ? "No verified transactions are in this workspace."
            : `${facts.dealCount} verified transactions are in this workspace.`}
        </p>
      </Tf>
      <Tf id="float-button" label="FloatButton">
        <Link
          href="/methods"
          className="inline-flex rounded-full border border-border px-3 py-2 text-sm"
        >
          Methods
        </Link>
      </Tf>
      <PatternSources surface="consumer" />
    </section>
  );
}

export default function ConsumerRecordTools() {
  return <ConsumerRecordToolsView facts={useTwentyFirstFacts()} />;
}
