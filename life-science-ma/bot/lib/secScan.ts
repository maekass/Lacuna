/**
 * Bounded SEC EDGAR scan. One EFTS query plus a rotating batch of
 * life-science acquirer submission files. No other host is fetched.
 */

import {
  type DatasetVerification,
  defaultSinceDate,
  EFTS_QUERY,
  filingIndexUrl,
  screenAnnouncement,
  type ScreenDecision,
  stripHtml,
  verifyLifeScienceDataset,
} from "./lifeScience.ts";

const PAUSE_MS = 200;
const EFTS_URL = "https://efts.sec.gov/LATEST/search-index";
const TICKER_URL = "https://www.sec.gov/files/company_tickers.json";
const MA_FORMS = new Set(["8-K", "8-K/A", "S-4", "S-4/A", "425", "DEFM14A"]);

export type FilingReview = {
  accession: string;
  cik: string;
  companyName: string;
  form: string;
  filingDate: string;
  sourceUrl: string;
  decision: ScreenDecision;
  reasons: string[];
  excerpt: string;
};

export type ScanResult = {
  sinceDate: string;
  secStatus: "ok" | "skipped" | "error";
  reason: string | null;
  eftsHitCount: number;
  tickersChecked: string[];
  tickersMissingFromSec: string[];
  deferredCount: number;
  reviewedAccessions: string[];
  staged: FilingReview[];
  rejected: FilingReview[];
  applicableWebsites: DatasetVerification["applicableWebsites"];
  nextCursor: number;
  publicationOccurred: false;
};

export type PendingFiling = {
  accession: string;
  cik: string;
  companyName: string;
  form: string;
  filingDate: string;
  items: string;
  description: string;
  highlight: string;
  primaryDocument: string;
};

function pause(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, PAUSE_MS);
  });
}

async function secGet(
  url: string,
  userAgent: string,
  accept: string,
): Promise<string> {
  const response = await fetch(url, {
    headers: { Accept: accept, "User-Agent": userAgent },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  const body = await response.text();
  await pause();
  return body;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null) return null;
  return value as Record<string, unknown>;
}

function stringField(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function highlightText(value: unknown): string {
  const record = asRecord(value);
  if (!record) return "";
  const chunks: string[] = [];
  for (const entry of Object.values(record)) {
    if (Array.isArray(entry)) {
      for (const part of entry) {
        if (typeof part === "string") chunks.push(stripHtml(part));
      }
    }
  }
  return chunks.join(" ").slice(0, 3500);
}

export function parseEfts(
  body: string,
): { total: number; filings: PendingFiling[] } {
  const parsed: unknown = JSON.parse(body);
  const root = asRecord(parsed);
  const hitsWrap = asRecord(root?.hits);
  const totalRecord = asRecord(hitsWrap?.total);
  const total = typeof totalRecord?.value === "number" ? totalRecord.value : 0;
  const rows = Array.isArray(hitsWrap?.hits) ? hitsWrap.hits : [];
  const filings: PendingFiling[] = [];
  for (const row of rows) {
    const hit = asRecord(row);
    const source = asRecord(hit?._source);
    if (!source) continue;
    const ciks = stringList(source.ciks);
    const names = stringList(source.display_names);
    const accession = stringField(source, "adsh");
    const cik = ciks[0]?.replace(/^0+/, "") ?? "";
    if (!cik || !accession) continue;
    const hitId = stringField(hit ?? {}, "_id");
    const fileFromId = hitId.includes(":")
      ? hitId.split(":").slice(1).join(":")
      : "";
    filings.push({
      accession,
      cik,
      companyName: names[0] ?? "Unknown",
      form: stringField(source, "form") || "8-K",
      filingDate: stringField(source, "file_date"),
      items: stringField(source, "items"),
      description: "",
      highlight: highlightText(hit?.highlight),
      primaryDocument: stringField(source, "file_name") || fileFromId,
    });
  }
  return { total, filings };
}

function tickerMap(body: string): Map<string, string> {
  const parsed: unknown = JSON.parse(body);
  const root = asRecord(parsed);
  const map = new Map<string, string>();
  if (!root) return map;
  for (const value of Object.values(root)) {
    const row = asRecord(value);
    if (!row) continue;
    const ticker = stringField(row, "ticker").toUpperCase();
    const cik = typeof row.cik_str === "number" ? String(row.cik_str) : "";
    if (ticker && cik) map.set(ticker, cik);
  }
  return map;
}

export function parseSubmissions(
  body: string,
  sinceDate: string,
  fallbackName: string,
): PendingFiling[] {
  const parsed: unknown = JSON.parse(body);
  const root = asRecord(parsed);
  const filings = asRecord(root?.filings);
  const recent = asRecord(filings?.recent);
  if (!recent) return [];
  const name = stringField(root ?? {}, "name") || fallbackName;
  const accessions = stringList(recent.accessionNumber);
  const dates = stringList(recent.filingDate);
  const forms = stringList(recent.form);
  const items = stringList(recent.items);
  const descriptions = stringList(recent.primaryDocDescription);
  const documents = stringList(recent.primaryDocument);
  const cikRaw = root?.cik;
  const cik = typeof cikRaw === "string"
    ? cikRaw.replace(/^0+/, "")
    : typeof cikRaw === "number"
    ? String(cikRaw)
    : "";
  const found: PendingFiling[] = [];
  for (let i = 0; i < accessions.length; i++) {
    const form = forms[i] ?? "";
    const filingDate = dates[i] ?? "";
    const item = items[i] ?? "";
    if (!MA_FORMS.has(form) || filingDate < sinceDate) continue;
    if ((form === "8-K" || form === "8-K/A") && !item.includes("2.01")) {
      continue;
    }
    const accession = accessions[i];
    if (!accession || !cik) continue;
    found.push({
      accession,
      cik,
      companyName: name,
      form,
      filingDate,
      items: item,
      description: descriptions[i] ?? "",
      highlight: "",
      primaryDocument: documents[i] ?? "",
    });
  }
  return found;
}

export function documentUrl(
  cik: string,
  accession: string,
  fileName: string,
): string {
  const digits = cik.replace(/\D/g, "").replace(/^0+/, "");
  const compact = accession.replace(/-/g, "");
  const file = fileName.replace(/^\/+/, "");
  return `https://www.sec.gov/Archives/edgar/data/${digits}/${compact}/${file}`;
}

/** First non-index HTML document linked from an SEC filing index. */
export function firstFilingDocument(indexHtml: string): string | null {
  for (const match of indexHtml.matchAll(/href="([^"]+\.html?)"/gi)) {
    const href = match[1];
    if (!href || href.includes("-index")) continue;
    if (href.startsWith("http://") || href.startsWith("https://")) return href;
    if (href.startsWith("/")) return `https://www.sec.gov${href}`;
    return href;
  }
  return null;
}

async function loadFilingExcerpt(
  filing: PendingFiling,
  userAgent: string,
): Promise<{ excerpt: string; sourceUrl: string; requests: number }> {
  if (filing.primaryDocument) {
    const sourceUrl = documentUrl(
      filing.cik,
      filing.accession,
      filing.primaryDocument,
    );
    const html = await secGet(sourceUrl, userAgent, "text/html");
    return {
      excerpt: stripHtml(html).slice(0, 3500),
      sourceUrl,
      requests: 1,
    };
  }
  const indexUrl = filingIndexUrl(filing.cik, filing.accession);
  const indexHtml = await secGet(indexUrl, userAgent, "text/html");
  const linked = firstFilingDocument(indexHtml);
  if (!linked) {
    return {
      excerpt: stripHtml(indexHtml).slice(0, 3500),
      sourceUrl: indexUrl,
      requests: 1,
    };
  }
  const sourceUrl = linked.startsWith("https://")
    ? linked
    : documentUrl(filing.cik, filing.accession, linked);
  const host = new URL(sourceUrl).hostname.toLowerCase();
  if (host !== "www.sec.gov" && host !== "sec.gov") {
    return {
      excerpt: stripHtml(indexHtml).slice(0, 3500),
      sourceUrl: indexUrl,
      requests: 1,
    };
  }
  const html = await secGet(sourceUrl, userAgent, "text/html");
  return { excerpt: stripHtml(html).slice(0, 3500), sourceUrl, requests: 2 };
}

function screenFiling(
  filing: PendingFiling,
  excerpt: string,
  sourceUrl: string,
): FilingReview {
  const text = [
    filing.form,
    filing.items ? `Item ${filing.items}` : "",
    filing.description,
    excerpt,
  ].filter(Boolean).join("\n");
  const screened = screenAnnouncement({
    text,
    companyName: filing.companyName,
  });
  return {
    accession: filing.accession,
    cik: filing.cik,
    companyName: filing.companyName,
    form: filing.form,
    filingDate: filing.filingDate,
    sourceUrl,
    decision: screened.decision,
    reasons: screened.reasons,
    excerpt: excerpt.slice(0, 400),
  };
}

export async function scanRecentFilings(options: {
  sinceDate?: string;
  maxDocuments?: number;
  batchSize?: number;
  startCursor?: number;
  seenAccessions?: readonly string[];
  now?: Date;
}): Promise<ScanResult> {
  const now = options.now ?? new Date();
  const sinceDate = options.sinceDate ?? defaultSinceDate(now);
  const maxDocuments = Math.min(options.maxDocuments ?? 12, 25);
  const batchSize = Math.min(options.batchSize ?? 8, 12);
  const startCursor = options.startCursor ?? 0;
  const verification = await verifyLifeScienceDataset(now);
  if ("error" in verification) {
    return {
      sinceDate,
      secStatus: "error",
      reason: verification.error,
      eftsHitCount: 0,
      tickersChecked: [],
      tickersMissingFromSec: [],
      deferredCount: 0,
      reviewedAccessions: [],
      staged: [],
      rejected: [],
      applicableWebsites: [],
      nextCursor: startCursor,
      publicationOccurred: false,
    };
  }

  const userAgent = process.env.SEC_EDGAR_USER_AGENT?.trim() || null;
  if (!userAgent) {
    return {
      sinceDate,
      secStatus: "skipped",
      reason:
        "SEC_EDGAR_USER_AGENT is not set. SEC fair access requires a contact string. No filings were fetched.",
      eftsHitCount: 0,
      tickersChecked: [],
      tickersMissingFromSec: [],
      deferredCount: 0,
      reviewedAccessions: [],
      staged: [],
      rejected: [],
      applicableWebsites: verification.applicableWebsites,
      nextCursor: startCursor,
      publicationOccurred: false,
    };
  }

  const errors: string[] = [];
  const tickers = verification.watchedTickers;
  const batch: string[] = [];
  for (let offset = 0; offset < batchSize && tickers.length > 0; offset++) {
    const ticker = tickers[(startCursor + offset) % tickers.length];
    if (ticker && !batch.includes(ticker)) batch.push(ticker);
  }
  const nextCursor = tickers.length === 0
    ? 0
    : (startCursor + batch.length) % tickers.length;

  const pending = new Map<string, PendingFiling>();
  let eftsHitCount = 0;
  try {
    const until = now.toISOString().slice(0, 10);
    const params = new URLSearchParams({
      q: EFTS_QUERY,
      dateRange: "custom",
      startdt: sinceDate,
      enddt: until,
      from: "0",
      size: "25",
    });
    params.append("forms", "8-K");
    const body = await secGet(
      `${EFTS_URL}?${params.toString()}`,
      userAgent,
      "application/json",
    );
    const efts = parseEfts(body);
    eftsHitCount = efts.total;
    for (const filing of efts.filings) pending.set(filing.accession, filing);
  } catch (error) {
    errors.push(
      error instanceof Error ? error.message : "EFTS search failed",
    );
  }

  const missing: string[] = [];
  let tickerLookup: Map<string, string> = new Map();
  try {
    tickerLookup = tickerMap(
      await secGet(TICKER_URL, userAgent, "application/json"),
    );
  } catch (error) {
    errors.push(
      error instanceof Error ? error.message : "SEC ticker map failed",
    );
  }

  for (const ticker of batch) {
    const cik = tickerLookup.get(ticker.toUpperCase());
    if (!cik) {
      missing.push(ticker);
      continue;
    }
    const padded = cik.padStart(10, "0");
    try {
      const body = await secGet(
        `https://data.sec.gov/submissions/CIK${padded}.json`,
        userAgent,
        "application/json",
      );
      for (const filing of parseSubmissions(body, sinceDate, ticker)) {
        if (!pending.has(filing.accession)) {
          pending.set(filing.accession, filing);
        }
      }
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : `submissions failed for ${ticker}`,
      );
    }
  }

  const staged: FilingReview[] = [];
  const rejected: FilingReview[] = [];
  const reviewedAccessions: string[] = [];
  const seen = new Set(options.seenAccessions ?? []);
  let fetched = 0;
  let deferredCount = 0;
  for (const filing of pending.values()) {
    if (seen.has(filing.accession)) continue;
    const localText = [filing.highlight, filing.description].filter(Boolean)
      .join(" ");
    let excerpt = localText;
    let sourceUrl = filing.primaryDocument
      ? documentUrl(filing.cik, filing.accession, filing.primaryDocument)
      : filingIndexUrl(filing.cik, filing.accession);
    if (excerpt.length < 80) {
      if (fetched >= maxDocuments) {
        deferredCount += 1;
        continue;
      }
      try {
        const loaded = await loadFilingExcerpt(filing, userAgent);
        fetched += loaded.requests;
        excerpt = loaded.excerpt;
        sourceUrl = loaded.sourceUrl;
      } catch (error) {
        fetched += 1;
        errors.push(
          error instanceof Error
            ? error.message
            : `filing document failed for ${filing.accession}`,
        );
        continue;
      }
    }
    const review = screenFiling(filing, excerpt, sourceUrl);
    reviewedAccessions.push(filing.accession);
    if (review.decision === "stage") staged.push(review);
    else if (rejected.length < 15) rejected.push(review);
  }

  const secStatus = errors.length > 0 && pending.size === 0 ? "error" : "ok";
  return {
    sinceDate,
    secStatus,
    reason: errors.length > 0 ? errors.join("; ") : null,
    eftsHitCount,
    tickersChecked: batch,
    tickersMissingFromSec: missing,
    deferredCount,
    reviewedAccessions,
    staged,
    rejected,
    applicableWebsites: verification.applicableWebsites,
    nextCursor,
    publicationOccurred: false,
  };
}
