/**
 * Life-science scope and announcement screen for the daily agent.
 *
 * Company scope matches `src/lib/data/medBiotechFilters.ts`. This copy stays
 * inside the agent package so the agent does not import the Next.js app.
 * Keep the sector lists aligned with that module.
 */

import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONSUMER_SECTORS = new Set([
  "Wearables",
  "General Wellness",
  "Consumer",
  "Sexual Wellness",
  "Wellness",
  "Mental Health",
]);

const MED_BIOTECH_SECTORS = new Set([
  "Therapeutics",
  "Biotech",
  "Tech Bio",
  "Medical Device",
  "Diagnostic",
  "Diagnostic (portfolio)",
  "Diagnostics",
  "Precision Medicine",
  "Dermatology",
  "Menopause",
  "Gynecological Surgery",
  "Breast Health",
  "Contraception",
  "Oncology",
  "Cardiovascular",
  "Fertility",
  "Pelvic Health",
  "Reproductive Health",
  "Maternal Health",
  "Reproductive",
]);

const MED_EVIDENCE = new Set([
  "clinical_therapeutic",
  "diagnostic_genomic",
  "fertility_science",
]);

const CARE_DELIVERY_KEEP_SECTORS = new Set(["Menopause", "Precision Medicine"]);

const CLINICAL_DIGITAL_KEYWORD =
  /trial|genomic|clinical|therapeutic|diagnostic|biotech|pharma|device|cures/i;

const SEC_CITATION_RE =
  /\bSEC(?:\s+EDGAR)?\b.*\b(8-K|10-K|10-Q|S-1|S-4|DEFM14A|EX-99(?:\.1)?)\b/i;

const CONSUMER_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: "consumer health", re: /\bconsumer health\b/i },
  { label: "consumer wellness", re: /\bconsumer wellness\b/i },
  { label: "wellness", re: /\bwellness\b/i },
  { label: "wearable", re: /\bwearables?\b/i },
  { label: "direct-to-consumer", re: /\bdirect-to-consumer\b|\bDTC\b/i },
  { label: "subscription app", re: /\bsubscription app\b/i },
  { label: "sexual wellness", re: /\bsexual wellness\b/i },
  { label: "period tracking", re: /\bperiod[- ]tracking\b/i },
  { label: "lifestyle brand", re: /\blifestyle brand\b/i },
  { label: "supplement", re: /\bsupplements?\b/i },
  { label: "fertility app", re: /\bfertility app\b/i },
];

const SERVICE_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: "fertility clinic", re: /\bfertility clinics?\b/i },
  { label: "ivf clinic", re: /\bivf clinics?\b/i },
  { label: "clinic chain", re: /\bclinic (chain|network|expansion)\b/i },
];

const ACQUISITION_RE =
  /\b(acquir\w*|acquisition|merger|merged|divest\w*|disposition of|asset purchase|tender offer|take-private|take private|item 2\.01)\b/i;

const WOMENS_HEALTH_RE =
  /\b(endometriosis|gynecolog\w*|gynaecolog\w*|menopause|maternal|obstetric\w*|contraception|ovarian|uterine|fibroids?|pelvic|breast cancer|cervical|prenatal|postpartum|pcos|polycystic|reproductive health|women's health|womens health|female health|in vitro|\bivf\b)\b/i;

const LIFE_SCIENCE_RE =
  /\b(therapeutics?|biotech|biopharm\w*|pharmaceuticals?|pharma|diagnostics?|medical device|biologics?|antibod(?:y|ies)|small molecule|clinical trial|fda|genomics?|assays?|biomarkers?|inpatient)\b/i;

const STRONG_LIFE_SCIENCE_RE =
  /\b(fda|\bind\b|\bbla\b|\bnda\b|therapeutics?|biologics?|antibod(?:y|ies)|small molecule|medical device)\b/i;

const SEC_HOSTS = new Set(["sec.gov", "efts.sec.gov", "data.sec.gov"]);

const STALE_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

export type ScreenDecision =
  | "stage"
  | "reject_consumer"
  | "reject_out_of_scope";

export type ScreenResult = {
  decision: ScreenDecision;
  reasons: string[];
};

export type CompanyRef = {
  id?: string;
  name: string;
  sector: string;
  evidenceClass?: string;
  description?: string;
  sources?: string[];
};

export type AcquirerRef = {
  id: string;
  name: string;
  sector?: string;
  ticker?: string;
};

export type AcquisitionRef = {
  id: string;
  targetId: string;
  acquirerId: string;
  targetName?: string;
  acquirerName?: string;
  announcedDate?: string;
  source?: string;
};

export type DatasetFile = {
  provenance?: { lastUpdated?: string; datasetVersion?: string };
  companies: CompanyRef[];
  acquirers: AcquirerRef[];
  acquisitions: AcquisitionRef[];
};

export type WebsiteRow = {
  host: string;
  citedDeals: number;
  fetched: boolean;
  reason: string;
};

export type DatasetVerification = {
  ok: boolean;
  datasetVersion: string | null;
  lastUpdated: string | null;
  stale: boolean;
  lifeScienceCompanyCount: number;
  lifeScienceDealCount: number;
  excludedConsumerCompanyCount: number;
  watchedTickers: string[];
  acquirersWithoutTicker: string[];
  missingSourceDeals: { id: string; targetName: string }[];
  integrityErrors: string[];
  applicableWebsites: WebsiteRow[];
  publicationOccurred: false;
};

/** Whether a company belongs in the medicine and biotech workspace. */
export function isMedBiotechRelevantCompany(company: CompanyRef): boolean {
  if (CONSUMER_SECTORS.has(company.sector)) return false;
  if (company.evidenceClass === "consumer_wellness") return false;

  if (company.sector === "Digital Health") {
    if (company.evidenceClass === "portfolio_investment") {
      const haystack = `${company.name} ${company.description ?? ""}`;
      return CLINICAL_DIGITAL_KEYWORD.test(haystack);
    }
    return false;
  }

  if (company.evidenceClass === "portfolio_investment") {
    return MED_BIOTECH_SECTORS.has(company.sector);
  }

  if (company.evidenceClass === "care_delivery") {
    return CARE_DELIVERY_KEEP_SECTORS.has(company.sector);
  }

  if (company.evidenceClass && MED_EVIDENCE.has(company.evidenceClass)) {
    return true;
  }

  return MED_BIOTECH_SECTORS.has(company.sector);
}

/** A citation is resolvable when it contains a URL or an SEC form name. */
export function sourceIsResolvable(source: string | undefined): boolean {
  if (!source?.trim()) return false;
  return /https?:\/\/[^\s)\]]+/i.test(source) || SEC_CITATION_RE.test(source);
}

function sentencesOf(text: string): string[] {
  const parts = text.split(/(?<=[.!?])\s+/);
  return parts.length > 0 ? parts : [text];
}

/** True when the words immediately before a match deny that match. */
function immediatelyNegated(before: string): boolean {
  return /\b(not|no|without|never|isn't|isnt|aren't|arent|exclud\w*|except)\s+(?:a|an|the|any)?\s*$/i
    .test(before);
}

function unnegatedLabels(
  text: string,
  patterns: ReadonlyArray<{ label: string; re: RegExp }>,
): string[] {
  const labels: string[] = [];
  for (const pattern of patterns) {
    const hit = sentencesOf(text).some((sentence) => {
      const match = pattern.re.exec(sentence);
      if (match === null || match.index === undefined) return false;
      return !immediatelyNegated(sentence.slice(0, match.index));
    });
    if (hit) labels.push(pattern.label);
  }
  return labels;
}

function hasUnnegated(text: string, pattern: RegExp): boolean {
  return sentencesOf(text).some((sentence) => {
    const match = pattern.exec(sentence);
    if (match === null || match.index === undefined) return false;
    return !immediatelyNegated(sentence.slice(0, match.index));
  });
}

/**
 * Gate a pasted announcement or filing excerpt.
 * An explicit consumer or wellness signal is rejected even when clinical words are also present.
 */
export function screenAnnouncement(input: {
  text: string;
  companyName?: string;
}): ScreenResult {
  const text = [input.companyName, input.text].filter((part) =>
    part !== undefined && part.trim() !== ""
  ).join("\n").trim();
  if (!text) {
    return { decision: "reject_out_of_scope", reasons: ["empty announcement"] };
  }

  const consumer = unnegatedLabels(text, CONSUMER_PATTERNS);
  if (consumer.length > 0) {
    return {
      decision: "reject_consumer",
      reasons: consumer.map((label) =>
        `explicit consumer or wellness signal: ${label}`
      ),
    };
  }

  const service = unnegatedLabels(text, SERVICE_PATTERNS);
  if (service.length > 0 && !hasUnnegated(text, STRONG_LIFE_SCIENCE_RE)) {
    return {
      decision: "reject_out_of_scope",
      reasons: service.map((label) =>
        `service business, not a life-science asset: ${label}`
      ),
    };
  }

  const reasons: string[] = [];
  if (!ACQUISITION_RE.test(text)) {
    reasons.push("no acquisition, merger, or Item 2.01 language");
  }
  if (!WOMENS_HEALTH_RE.test(text)) {
    reasons.push("no women's health or sex-specific biology term");
  }
  if (!LIFE_SCIENCE_RE.test(text)) {
    reasons.push(
      "no life-science term (therapeutic, diagnostic, device, biotech, FDA)",
    );
  }
  if (reasons.length > 0) {
    return { decision: "reject_out_of_scope", reasons };
  }

  return {
    decision: "stage",
    reasons: [
      "acquisition language, women's health biology, and a life-science term are all present",
    ],
  };
}

async function fileExists(candidate: string): Promise<boolean> {
  try {
    await access(candidate);
    return true;
  } catch {
    return false;
  }
}

/** Walk upward from the repo, the process cwd, and this file to the verified dataset. */
export async function findDatasetPath(): Promise<string | null> {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const starts = [
    process.env.LACUNA_REPO_ROOT,
    process.cwd(),
    path.resolve(here, "../../.."),
  ].filter((value): value is string => Boolean(value));
  const seen = new Set<string>();
  for (const start of starts) {
    let dir = path.resolve(start);
    for (let depth = 0; depth < 6; depth++) {
      if (seen.has(dir)) break;
      seen.add(dir);
      const candidate = path.join(dir, "src", "data", "dataset.verified.json");
      if (await fileExists(candidate)) return candidate;
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return null;
}

function isDatasetFile(value: unknown): value is DatasetFile {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.companies) &&
    Array.isArray(record.acquirers) &&
    Array.isArray(record.acquisitions);
}

export async function loadDataset(): Promise<
  | { path: string; dataset: DatasetFile }
  | { path: string | null; dataset: null }
> {
  const datasetPath = await findDatasetPath();
  if (!datasetPath) return { path: null, dataset: null };
  const raw = await readFile(datasetPath, "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!isDatasetFile(parsed)) return { path: datasetPath, dataset: null };
  return { path: datasetPath, dataset: parsed };
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function applicableWebsites(deals: AcquisitionRef[]): WebsiteRow[] {
  const counts = new Map<string, number>();
  for (const deal of deals) {
    const hosts = new Set<string>();
    for (const match of deal.source?.matchAll(/https?:\/\/[^\s)\]]+/gi) ?? []) {
      const host = hostOf(match[0]);
      if (host) hosts.add(host);
    }
    for (const host of hosts) {
      counts.set(host, (counts.get(host) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([host, citedDeals]) => {
      const fetched = SEC_HOSTS.has(host);
      return {
        host,
        citedDeals,
        fetched,
        reason: fetched
          ? "SEC EDGAR connector. Recent filings are queried on sec.gov, efts.sec.gov, and data.sec.gov."
          : "Cited on a life-science deal. This run has no bounded connector for that host.",
      };
    });
}

function lastUpdatedIsStale(
  lastUpdated: string | undefined,
  now: Date,
): boolean {
  if (!lastUpdated || !/^\d{4}-\d{2}-\d{2}$/.test(lastUpdated)) return true;
  const then = Date.parse(`${lastUpdated}T00:00:00Z`);
  if (Number.isNaN(then)) return true;
  return now.getTime() - then > STALE_AFTER_MS;
}

export type WatchedAcquirer = {
  id: string;
  name: string;
  ticker: string | null;
};

/** Public life-science acquirers whose later filings are worth reading. */
export function watchedAcquirers(
  dataset: DatasetFile,
  lifeScienceTargetIds: Set<string>,
): WatchedAcquirer[] {
  const acquirersById = new Map(dataset.acquirers.map((row) => [row.id, row]));
  const hits = new Map<string, WatchedAcquirer>();
  for (const deal of dataset.acquisitions) {
    if (!lifeScienceTargetIds.has(deal.targetId)) continue;
    const acquirer = acquirersById.get(deal.acquirerId);
    if (!acquirer) continue;
    const sector = acquirer.sector ?? "";
    if (CONSUMER_SECTORS.has(sector) || sector === "Digital Health") continue;
    const ticker = acquirer.ticker?.trim() || null;
    hits.set(acquirer.id, { id: acquirer.id, name: acquirer.name, ticker });
  }
  return [...hits.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Read-only check of the life-science slice. Does not write the dataset. */
export async function verifyLifeScienceDataset(
  now = new Date(),
): Promise<DatasetVerification | { ok: false; error: string }> {
  const loaded = await loadDataset();
  if (!loaded.path || !loaded.dataset) {
    return {
      ok: false,
      error:
        "dataset.verified.json was not found or is not a verified dataset.",
    };
  }
  const dataset = loaded.dataset;
  const companies = dataset.companies.filter((company) => company.id);
  const lifeScience = companies.filter(isMedBiotechRelevantCompany);
  const lifeScienceIds = new Set(
    lifeScience.map((company) => company.id).filter((id): id is string =>
      Boolean(id)
    ),
  );
  const deals = dataset.acquisitions.filter((deal) =>
    lifeScienceIds.has(deal.targetId)
  );
  const watched = watchedAcquirers(dataset, lifeScienceIds);
  const integrityErrors: string[] = [];
  const companyIds = new Set(companies.map((company) => company.id));
  const acquirerIds = new Set(dataset.acquirers.map((row) => row.id));
  for (const deal of deals) {
    if (!companyIds.has(deal.targetId)) {
      integrityErrors.push(`${deal.id} target ${deal.targetId} is missing`);
    }
    if (!acquirerIds.has(deal.acquirerId)) {
      integrityErrors.push(`${deal.id} acquirer ${deal.acquirerId} is missing`);
    }
  }
  const missingSourceDeals = deals.filter((deal) =>
    !sourceIsResolvable(deal.source)
  ).map((deal) => ({
    id: deal.id,
    targetName: deal.targetName ?? deal.targetId,
  }));
  const lastUpdated = dataset.provenance?.lastUpdated ?? null;
  return {
    ok: integrityErrors.length === 0,
    datasetVersion: dataset.provenance?.datasetVersion ?? null,
    lastUpdated,
    stale: lastUpdatedIsStale(lastUpdated ?? undefined, now),
    lifeScienceCompanyCount: lifeScience.length,
    lifeScienceDealCount: deals.length,
    excludedConsumerCompanyCount: companies.length - lifeScience.length,
    watchedTickers: watched.flatMap((row) => row.ticker ? [row.ticker] : []),
    acquirersWithoutTicker: watched.filter((row) => !row.ticker).map((row) =>
      row.name
    ),
    missingSourceDeals,
    integrityErrors,
    applicableWebsites: applicableWebsites(deals),
    publicationOccurred: false,
  };
}

function skipBlock(
  html: string,
  lower: string,
  start: number,
  tag: string,
): number {
  const closeAt = lower.indexOf(`</${tag}`, start);
  if (closeAt === -1) return html.length;
  const end = html.indexOf(">", closeAt);
  return end === -1 ? html.length : end + 1;
}

/** Drop tags so the screen reads words. Entities stay encoded. */
export function stripHtml(html: string): string {
  const lower = html.toLowerCase();
  let text = "";
  let index = 0;
  while (index < html.length) {
    if (html[index] !== "<") {
      text += html[index];
      index += 1;
      continue;
    }
    const head = lower.slice(index, index + 7);
    if (head.startsWith("<script")) {
      index = skipBlock(html, lower, index + 7, "script");
    } else if (head.startsWith("<style")) {
      index = skipBlock(html, lower, index + 6, "style");
    } else {
      const end = html.indexOf(">", index + 1);
      index = end === -1 ? html.length : end + 1;
    }
    text += " ";
  }
  return text.replace(/\s+/g, " ").trim();
}

export const EFTS_QUERY =
  `"Item 2.01" AND ("endometriosis" OR "gynecolog" OR "menopause" OR "ovarian" OR "uterine" OR "maternal" OR "contraception" OR "breast" OR "fertility" OR "women's health")`;

export function defaultSinceDate(now = new Date()): string {
  const day = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  return day.toISOString().slice(0, 10);
}

export function filingIndexUrl(cik: string, accession: string): string {
  const digits = cik.replace(/\D/g, "").replace(/^0+/, "");
  const dashed = accession.includes("-")
    ? accession
    : accession.replace(/^(\d{10})(\d{2})(\d+)$/, "$1-$2-$3");
  const compact = dashed.replace(/-/g, "");
  return `https://www.sec.gov/Archives/edgar/data/${digits}/${compact}/${dashed}-index.html`;
}
