"use client";

import { type FormEvent, useState } from "react";
import {
  MARKET_CONTEXT_CATALOG,
  type MarketContextResult,
} from "@/lib/ingestion/marketContext";

type LookupStatus = "idle" | "loading" | "done" | "error";

/** Name lookup for the five after-market public files. Strings only; no derived totals. */
export default function MarketContextLookup() {
  const [name, setName] = useState("");
  const [status, setStatus] = useState<LookupStatus>("idle");
  const [result, setResult] = useState<MarketContextResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = name.trim();
    setStatus("loading");
    setError(null);
    try {
      const response = await fetch(
        `/api/enrichment/market-context?name=${encodeURIComponent(query)}`,
      );
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = body !== null &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
          ? body.error
          : "Lookup failed";
        setResult(null);
        setError(message);
        setStatus("error");
        return;
      }
      setResult(body as MarketContextResult);
      setStatus("done");
    } catch (lookupError) {
      setResult(null);
      setError(
        lookupError instanceof Error ? lookupError.message : "Lookup failed",
      );
      setStatus("error");
    }
  }

  return (
    <div className="space-y-5">
      <ul className="grid gap-3 md:grid-cols-2">
        {MARKET_CONTEXT_CATALOG.map((entry) => (
          <li
            key={entry.id}
            className="rounded-xl border border-lacuna-lavender/40 bg-white/70 p-4"
          >
            <p className="text-sm font-medium text-lacuna-plum">
              {entry.title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/80">
              {entry.caveat}
            </p>
            <a
              href={entry.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-xs font-medium text-lacuna-plum underline underline-offset-2"
            >
              Source file
            </a>
          </li>
        ))}
      </ul>

      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 text-sm text-lacuna-blue">
          <span className="mb-1 block text-xs font-medium text-lacuna-plum">
            Company, product, or clinic name
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            name="name"
            minLength={3}
            maxLength={80}
            required
            placeholder="Organon"
            className="w-full rounded-lg border border-lacuna-lavender/50 bg-white px-3 py-2 text-sm text-lacuna-plum"
          />
        </label>
        <button
          type="submit"
          disabled={status === "loading"}
          className="self-end rounded-full border border-lacuna-lavender/50 px-4 py-2 text-sm font-medium text-lacuna-plum hover:bg-lacuna-lavender/20 disabled:opacity-60"
        >
          {status === "loading" ? "Looking up…" : "Look up public records"}
        </button>
      </form>

      {error
        ? <p className="text-sm text-lacuna-plum" role="alert">{error}</p>
        : null}

      {result
        ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-lacuna-blue">
              {result.notice}
            </p>
            {result.sources.map((source) => (
              <section
                key={source.id}
                className="rounded-xl border border-lacuna-lavender/40 bg-white/70 p-4"
              >
                <h3 className="text-sm font-medium text-lacuna-plum">
                  {source.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-lacuna-blue/80">
                  {source.caveat}
                </p>
                {source.matchNote
                  ? (
                    <p className="mt-2 text-sm text-lacuna-blue">
                      {source.matchNote}
                    </p>
                  )
                  : null}
                {source.error
                  ? (
                    <p className="mt-2 text-sm text-lacuna-plum">
                      {source.error}
                    </p>
                  )
                  : null}
                {source.rows.length > 0
                  ? (
                    <ul className="mt-3 space-y-3">
                      {source.rows.map((item, index) => (
                        <li
                          key={`${source.id}-${index}`}
                          className="grid gap-1 border-t border-lacuna-lavender/30 pt-2 text-xs text-lacuna-blue"
                        >
                          {item.cells.map((entry) => (
                            <p key={entry.label}>
                              <span className="font-medium text-lacuna-plum">
                                {entry.label}:
                              </span>{" "}
                              {entry.value}
                            </p>
                          ))}
                        </li>
                      ))}
                    </ul>
                  )
                  : null}
                <a
                  href={source.lookupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-xs font-medium text-lacuna-plum underline underline-offset-2"
                >
                  Open this lookup
                </a>
              </section>
            ))}
          </div>
        )
        : null}
    </div>
  );
}
