/**
 * Bounded lookups against public files the verified deal record does not join.
 * Each source returns recorded fields only. Nothing here is a deal value,
 * a rate, or a company total.
 */

import type {
  FreeApiSourceResult,
  MarketContextSourceId,
} from "@/lib/ingestion/freeApi/types";

const ART_ROWS = "https://data.cdc.gov/resource/cchw-gdwa.json";
const ART_PAGE =
  "https://data.cdc.gov/Assisted-Reproductive-Technology-ART-/2023-Final-Assisted-Reproductive-Technology-ART-Su/cchw-gdwa";
const OPEN_PAYMENTS_QUERY =
  "https://openpaymentsdata.cms.gov/api/1/datastore/query/e6b17c6a-2534-4207-a4a1-6746a14911ff/0";
const OPEN_PAYMENTS_PAGE =
  "https://openpaymentsdata.cms.gov/dataset/e6b17c6a-2534-4207-a4a1-6746a14911ff";
const MEDICAID_QUERY =
  "https://data.medicaid.gov/api/1/datastore/query/158a1baa-5506-400a-8ec3-97756f0b0536/0";
const MEDICAID_PAGE =
  "https://data.medicaid.gov/dataset/158a1baa-5506-400a-8ec3-97756f0b0536";
const ORANGE_BOOK = "https://api.fda.gov/drug/orangebook.json";
const ORANGE_BOOK_PAGE =
  "https://www.fda.gov/drugs/drug-approvals-and-databases/orange-book-data-files";
const DEVICE_EVENTS = "https://api.fda.gov/device/event.json";
const DEVICE_EVENTS_PAGE =
  "https://open.fda.gov/apis/device/event/how-to-use-the-endpoint/";

const FETCH_MS = 8_000;
const USER_AGENT =
  "Lacuna-Research/1.0 (educational research; https://github.com/maekass/Lacuna)";
const NOTICE =
  "Public-record context for a name. These rows are not verified transactions, deal values, or rates.";

export interface MarketContextCell {
  label: string;
  value: string;
}

export interface MarketContextRow {
  cells: MarketContextCell[];
}

export interface MarketContextSource {
  id: MarketContextSourceId;
  title: string;
  ok: boolean;
  caveat: string;
  sourceUrl: string;
  lookupUrl: string;
  error?: string;
  matchNote?: string;
  rows: MarketContextRow[];
}

export interface MarketContextResult {
  query: string;
  fetchedAt: string;
  notice: string;
  sources: MarketContextSource[];
}

interface CatalogEntry {
  id: MarketContextSourceId;
  title: string;
  caveat: string;
  sourceUrl: string;
}

export const MARKET_CONTEXT_CATALOG: readonly CatalogEntry[] = [
  {
    id: "cdc_art",
    title: "CDC ART clinic file",
    caveat:
      "2023 final clinic success-rate rows. A clinic outcome is not the device maker's outcome.",
    sourceUrl: ART_PAGE,
  },
  {
    id: "open_payments",
    title: "CMS Open Payments",
    caveat:
      "2024 general-payment rows. An individual payment is not a company total and not clinical value.",
    sourceUrl: OPEN_PAYMENTS_PAGE,
  },
  {
    id: "medicaid_sdud",
    title: "Medicaid State Drug Utilization",
    caveat:
      "2025 outpatient-drug rows. Dollars are before rebate. A suppressed cell is not zero.",
    sourceUrl: MEDICAID_PAGE,
  },
  {
    id: "orange_book",
    title: "FDA Orange Book",
    caveat:
      "Listed patent and exclusivity dates. A listed date is not a generic launch date.",
    sourceUrl: ORANGE_BOOK_PAGE,
  },
  {
    id: "device_events",
    title: "openFDA device events",
    caveat:
      "MAUDE report counts by event type. A report count is not a rate. There is no denominator.",
    sourceUrl: DEVICE_EVENTS_PAGE,
  },
];

/** Name token safe to interpolate into public-API queries. */
export function marketContextQuery(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (trimmed.length < 3 || trimmed.length > 80) return null;
  if (!/^[\p{L}\p{N}&.' -]+$/u.test(trimmed)) return null;
  return trimmed;
}

function cell(label: string, value: string): MarketContextCell {
  return { label, value };
}

function row(cells: MarketContextCell[]): MarketContextRow {
  return { cells };
}

function recordedScalar(value: unknown): string {
  if (typeof value === "string") {
    const trimmed = value.trim().replace(/^"+|"+$/g, "");
    return trimmed.length > 0 ? trimmed : "not recorded";
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "not recorded";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function sourceShell(
  entry: CatalogEntry,
  lookupUrl: string,
): MarketContextSource {
  return {
    id: entry.id,
    title: entry.title,
    ok: false,
    caveat: entry.caveat,
    sourceUrl: entry.sourceUrl,
    lookupUrl,
    rows: [],
  };
}

function catalog(id: MarketContextSourceId): CatalogEntry {
  const entry = MARKET_CONTEXT_CATALOG.find((item) => item.id === id);
  if (!entry) throw new Error(`Missing market-context catalog entry ${id}`);
  return entry;
}

async function readJson(url: string, init?: RequestInit): Promise<
  { status: number; body: unknown }
> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(FETCH_MS),
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...(init?.headers ?? {}),
    },
  });
  if (response.status === 404) return { status: 404, body: null };
  const body: unknown = response.ok ? await response.json() : null;
  return { status: response.status, body };
}

async function fetchArt(query: string): Promise<MarketContextSource> {
  const like = query.toUpperCase().replaceAll("'", "''");
  const url = new URL(ART_ROWS);
  url.searchParams.set(
    "$select",
    "clinicid,facilityname,city,locationabbr,type,topic,`filter`,breakout_category,breakout,question,data_value,data_value_footnote",
  );
  url.searchParams.set("$where", `upper(facilityname) like '%${like}%'`);
  url.searchParams.set("$limit", "8");
  const result = sourceShell(catalog("cdc_art"), url.toString());
  try {
    const { status, body } = await readJson(url.toString());
    if (status !== 200 || !Array.isArray(body)) {
      result.error = `CDC ART returned HTTP ${status}`;
      return result;
    }
    result.ok = true;
    result.matchNote = body.length === 0
      ? "No clinic name in the 2023 file matched. The search is the clinic name, so a manufacturer is often absent."
      : `${body.length} clinic rows from the 2023 file. The file has more breakouts than this sample.`;
    result.rows = body.slice(0, 8).map((item) => {
      const record = asRecord(item) ?? {};
      const place = [
        recordedScalar(record.city),
        recordedScalar(record.locationabbr),
      ]
        .filter((part) => part !== "not recorded")
        .join(", ");
      return row([
        cell("Clinic", recordedScalar(record.facilityname)),
        cell("Place", place || "not recorded"),
        cell("Type", recordedScalar(record.type)),
        cell("Topic", recordedScalar(record.topic)),
        cell("Patient group", recordedScalar(record.filter)),
        cell("Breakout", recordedScalar(record.breakout_category)),
        cell("Breakout value", recordedScalar(record.breakout)),
        cell("Question", recordedScalar(record.question)),
        cell("Recorded value", recordedScalar(record.data_value)),
        cell("Footnote", recordedScalar(record.data_value_footnote)),
      ]);
    });
    return result;
  } catch (error) {
    result.error = error instanceof Error ? error.message : "CDC ART failed";
    return result;
  }
}

async function fetchOpenPayments(query: string): Promise<MarketContextSource> {
  const result = sourceShell(catalog("open_payments"), OPEN_PAYMENTS_PAGE);
  try {
    const { status, body } = await readJson(OPEN_PAYMENTS_QUERY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        limit: 5,
        properties: [
          "applicable_manufacturer_or_applicable_gpo_making_payment_name",
          "total_amount_of_payment_usdollars",
          "nature_of_payment_or_transfer_of_value",
          "program_year",
          "covered_recipient_type",
        ],
        conditions: [{
          resource: "t",
          property:
            "applicable_manufacturer_or_applicable_gpo_making_payment_name",
          value: `%${query.toUpperCase()}%`,
          operator: "like",
        }],
      }),
    });
    const record = asRecord(body);
    const rows = asArray(record?.results);
    if (status !== 200 || !record) {
      result.error = status === 403
        ? "Open Payments blocked the automated query. Use the source link for the 2024 general-payment file."
        : `Open Payments returned HTTP ${status}. The general-payment file is large; use the source link.`;
      return result;
    }
    result.ok = true;
    const count = recordedScalar(record.count);
    result.matchNote = count === "not recorded"
      ? "Individual 2024 general-payment rows. Not a company total."
      : `${count} matching 2024 general-payment rows. The sample below is not a company total.`;
    result.rows = rows.slice(0, 5).map((item) => {
      const payment = asRecord(item) ?? {};
      return row([
        cell(
          "Payer",
          recordedScalar(
            payment
              .applicable_manufacturer_or_applicable_gpo_making_payment_name,
          ),
        ),
        cell(
          "Amount recorded",
          recordedScalar(payment.total_amount_of_payment_usdollars),
        ),
        cell(
          "Nature",
          recordedScalar(payment.nature_of_payment_or_transfer_of_value),
        ),
        cell("Recipient type", recordedScalar(payment.covered_recipient_type)),
        cell("Program year", recordedScalar(payment.program_year)),
      ]);
    });
    return result;
  } catch (error) {
    result.error = error instanceof Error
      ? `${error.message} The general-payment file often times out; the source link still opens the dataset.`
      : "Open Payments failed";
    return result;
  }
}

async function fetchMedicaid(query: string): Promise<MarketContextSource> {
  const result = sourceShell(catalog("medicaid_sdud"), MEDICAID_PAGE);
  try {
    const { status, body } = await readJson(MEDICAID_QUERY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        limit: 8,
        properties: [
          "utilization_type",
          "state",
          "year",
          "quarter",
          "product_name",
          "ndc",
          "number_of_prescriptions",
          "total_amount_reimbursed",
          "suppression_used",
        ],
        conditions: [{
          resource: "t",
          property: "product_name",
          value: `%${query.toUpperCase()}%`,
          operator: "like",
        }],
      }),
    });
    const record = asRecord(body);
    if (status !== 200 || !record) {
      result.error = `Medicaid utilization returned HTTP ${status}`;
      return result;
    }
    result.ok = true;
    const count = recordedScalar(record.count);
    if (count === "0") {
      result.matchNote =
        "No product name matched. This file is searched by the drug name on the label, not the company name. Dollars are before rebate.";
    } else if (count === "not recorded") {
      result.matchNote =
        "2025 product-name matches. Dollars are before rebate.";
    } else {
      result.matchNote =
        `${count} product-name matches in the 2025 file. At most 8 rows are shown. Dollars are before rebate.`;
    }
    result.rows = asArray(record.results).slice(0, 8).map((item) => {
      const drug = asRecord(item) ?? {};
      const suppressed = recordedScalar(drug.suppression_used) === "true";
      return row([
        cell("Product", recordedScalar(drug.product_name)),
        cell("NDC", recordedScalar(drug.ndc)),
        cell("Payment system", medicaidPaymentSystem(drug.utilization_type)),
        cell("State", recordedScalar(drug.state)),
        cell("Year", recordedScalar(drug.year)),
        cell("Quarter", recordedScalar(drug.quarter)),
        cell(
          "Prescriptions",
          suppressed
            ? "suppressed"
            : recordedScalar(drug.number_of_prescriptions),
        ),
        cell(
          "Amount reimbursed",
          suppressed
            ? "suppressed"
            : recordedScalar(drug.total_amount_reimbursed),
        ),
      ]);
    });
    return result;
  } catch (error) {
    result.error = error instanceof Error
      ? error.message
      : "Medicaid utilization failed";
    return result;
  }
}

/** CMS record ids: FFSU is fee-for-service, MCOU is managed care. */
function medicaidPaymentSystem(value: unknown): string {
  const code = recordedScalar(value);
  if (code === "FFSU") return "Fee-for-service (FFSU)";
  if (code === "MCOU") return "Managed care (MCOU)";
  return code;
}

function recordedStrength(product: Record<string, unknown>): string {
  const direct = recordedScalar(product.strength);
  if (direct !== "not recorded") return direct;
  const parts = asArray(product.active_ingredients).flatMap((item) => {
    const ingredient = asRecord(item);
    if (!ingredient) return [];
    const name = recordedScalar(ingredient.name);
    const strength = recordedScalar(ingredient.strength);
    if (name === "not recorded" && strength === "not recorded") return [];
    if (name === "not recorded") return [strength];
    if (strength === "not recorded") return [name];
    return [`${name} ${strength}`];
  });
  return parts.length > 0 ? parts.join("; ") : "not recorded";
}

function joinedDates(items: unknown[], field: string): string {
  const dates = items
    .map((item) => recordedScalar(asRecord(item)?.[field]))
    .filter((value) => value !== "not recorded");
  return dates.length > 0 ? dates.join("; ") : "not recorded";
}

async function fetchOrangeBook(query: string): Promise<MarketContextSource> {
  const applicant = await readOrangeBook(
    query,
    "products.application_full_name",
    "First applicant-name matches returned by openFDA, not the full portfolio. Listed dates are not generic launch dates.",
  );
  if (!applicant.ok || applicant.rows.length > 0) return applicant;
  return readOrangeBook(
    query,
    "products.brand_name",
    "No applicant name matched. These are the first brand-name matches, not the full portfolio. Listed dates are not generic launch dates.",
  );
}

async function readOrangeBook(
  query: string,
  field: string,
  matchNote: string,
): Promise<MarketContextSource> {
  const search = `${field}:"${query.toUpperCase()}"`;
  const url = `${ORANGE_BOOK}?${new URLSearchParams({ search, limit: "5" })}`;
  const result = sourceShell(catalog("orange_book"), url);
  try {
    const { status, body } = await readJson(url);
    if (status === 404) {
      result.ok = true;
      result.matchNote = field.endsWith("brand_name")
        ? "No Orange Book applicant or brand name matched."
        : "No Orange Book applicant name matched.";
      return result;
    }
    const record = asRecord(body);
    if (status !== 200 || !record) {
      result.error = `Orange Book returned HTTP ${status}`;
      return result;
    }
    result.ok = true;
    const applications = asArray(record.results).slice(0, 5);
    result.matchNote = matchNote;
    const rows: MarketContextRow[] = [];
    for (const application of applications) {
      const entry = asRecord(application) ?? {};
      const products = asArray(entry.products);
      const shown = products.length > 0 ? products.slice(0, 2) : [null];
      for (const product of shown) {
        if (rows.length >= 8) break;
        const item = asRecord(product) ?? {};
        rows.push(row([
          cell("Brand", recordedScalar(item.brand_name)),
          cell("Applicant", recordedScalar(item.application_full_name)),
          cell("Application", recordedScalar(item.application_number)),
          cell("Product number", recordedScalar(entry.product_number)),
          cell("Strength", recordedStrength(item)),
          cell("Marketing status", recordedScalar(item.marketing_status)),
          cell(
            "Patent expirations recorded",
            joinedDates(asArray(entry.patents), "expiration_date"),
          ),
          cell(
            "Exclusivity expirations recorded",
            joinedDates(
              asArray(entry.exclusivity),
              "exclusivity_expiration_date",
            ),
          ),
        ]));
      }
    }
    result.rows = rows;
    return result;
  } catch (error) {
    result.error = error instanceof Error
      ? error.message
      : "Orange Book failed";
    return result;
  }
}

async function fetchDeviceEvents(query: string): Promise<MarketContextSource> {
  const search = `device.manufacturer_d_name:"${query.toUpperCase()}"`;
  const url = `${DEVICE_EVENTS}?${new URLSearchParams({
    search,
    count: "event_type.exact",
  })}`;
  const result = sourceShell(catalog("device_events"), url);
  try {
    const { status, body } = await readJson(url);
    if (status === 404) {
      result.ok = true;
      result.matchNote =
        "No MAUDE manufacturer name matched. This is not a zero rate.";
      return result;
    }
    const record = asRecord(body);
    if (status !== 200 || !record) {
      result.error = `Device events returned HTTP ${status}`;
      return result;
    }
    result.ok = true;
    const counts = asArray(record.results);
    result.matchNote =
      "Report counts for this manufacturer name. Not a rate and not a denominator.";
    result.rows = counts.map((item) => {
      const count = asRecord(item) ?? {};
      const term = recordedScalar(count.term);
      return row([
        cell("Event type", term === "not recorded" ? "blank" : term),
        cell("Reports", recordedScalar(count.count)),
      ]);
    });
    return result;
  } catch (error) {
    result.error = error instanceof Error
      ? error.message
      : "Device events failed";
    return result;
  }
}

const FETCHERS: Record<
  MarketContextSourceId,
  (query: string) => Promise<MarketContextSource>
> = {
  cdc_art: fetchArt,
  open_payments: fetchOpenPayments,
  medicaid_sdud: fetchMedicaid,
  orange_book: fetchOrangeBook,
  device_events: fetchDeviceEvents,
};

/** One after-market file, shaped for the free-API batch downloader. */
export async function fetchMarketContextSource(
  id: MarketContextSourceId,
  query: string,
): Promise<FreeApiSourceResult> {
  const source = await FETCHERS[id](query);
  return {
    source: id,
    ok: source.ok,
    fetchedAt: new Date().toISOString(),
    url: source.lookupUrl,
    error: source.error,
    data: source,
  };
}

/** Look up one name across the five after-market files. One failure stays on its source. */
export async function fetchMarketContext(
  query: string,
): Promise<MarketContextResult> {
  const sources = await Promise.all(
    MARKET_CONTEXT_CATALOG.map((entry) => FETCHERS[entry.id](query)),
  );
  return {
    query,
    fetchedAt: new Date().toISOString(),
    notice: NOTICE,
    sources,
  };
}
