import {
  BASIS_NOT_RECORDED,
  ledgerBasisLabel,
  withBasisLabel,
} from "@/lib/data/valueBasisLabel";
import {
  type CitationEntry,
  companyCitations,
  dealCitations,
  type FieldDiscrepancy,
  fieldDiscrepancy,
  fieldUrl,
  partiesValue,
  type UnresolvedCitation,
} from "./citationSidecar";
import type { DealDetail, DealTarget, VerifiedAcquisition } from "./dealTypes";
import { formatDealDate } from "./formatDealDate";
import { inferSourceUrl } from "./inferSourceUrl";

export interface ResolvedLink {
  readonly title: string;
  readonly url: string;
  readonly host: string;
}

export interface FieldCitationRow {
  readonly field: string;
  readonly label: string;
  readonly value: string;
  readonly link?: ResolvedLink;
  readonly discrepancy?: FieldDiscrepancy;
}

export interface SourceListItem {
  readonly text: string;
  readonly url?: string;
}

export interface FieldCitationLedger {
  readonly dealLinks: readonly ResolvedLink[];
  readonly companyLinks: readonly ResolvedLink[];
  readonly dealFields: readonly FieldCitationRow[];
  readonly companyFields: readonly FieldCitationRow[];
  readonly dealUnresolved?: UnresolvedCitation;
  readonly companyUnresolved?: UnresolvedCitation;
  readonly summary: string;
}

/** Valuation amounts stay in the economics panel, which applies its own gate. */
const BASIS_LEDGER_ONLY = "Recorded in the economic evidence ledger";

/** Short host label for a source URL. */
export function sourceHost(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "sec.gov" ? "SEC EDGAR" : host;
  } catch {
    return url;
  }
}

function link(url: string, title?: string): ResolvedLink {
  const host = sourceHost(url);
  return { url, host, title: title?.trim() || host };
}

function titleBeforeUrl(text: string, url: string): string {
  return text.slice(0, text.indexOf(url)).replace(/[\s:—–-]+$/, "");
}

function money(millions: number, basis = BASIS_NOT_RECORDED): string {
  return withBasisLabel(`$${millions.toLocaleString("en-US")}M`, basis);
}

function embeddedLinks(citations: readonly string[]): ResolvedLink[] {
  const out: ResolvedLink[] = [];
  for (const citation of citations) {
    const url = inferSourceUrl(citation);
    if (url) out.push(link(url, titleBeforeUrl(citation, url)));
  }
  return out;
}

function dedupe(links: readonly ResolvedLink[]): ResolvedLink[] {
  const seen = new Set<string>();
  return links.filter((row) => {
    if (seen.has(row.url)) return false;
    seen.add(row.url);
    return true;
  });
}

/** Public URLs for one deal: embedded in the stored source, then the sidecar. */
export function dealLinks(acq: VerifiedAcquisition): ResolvedLink[] {
  const entry = dealCitations(acq.id);
  if (entry.unresolved) return [];
  const parts = acq.source.split(/[;|]/).map((part) => part.trim());
  return dedupe([
    ...embeddedLinks(parts),
    ...entry.sources.map((source) => link(source.url, source.title)),
  ]);
}

/**
 * Public URLs for one company: its own citations, then sidecar rows, then
 * the transactions that name it as the target.
 */
export function companyLinks(
  company: DealTarget,
  acquisitions: readonly VerifiedAcquisition[],
): ResolvedLink[] {
  const own = company.sources ?? [];
  const related = acquisitions.filter((acq) => acq.targetId === company.id)
    .flatMap((acq) => {
      const [first] = dealLinks(acq);
      return first
        ? [link(first.url, `${acq.acquirerName} transaction source`)]
        : [];
    });
  return dedupe([
    ...embeddedLinks(own),
    ...companyCitations(company.id).sources.map((source) =>
      link(source.url, source.title)
    ),
    ...related,
  ]);
}

/** Stored company citations with a URL where one is known, plus sidecar rows. */
export function companySourceList(company: DealTarget): SourceListItem[] {
  const extra = companyCitations(company.id).sources;
  const stored = (company.sources ?? []).map((text) => {
    const embedded = inferSourceUrl(text);
    if (embedded) {
      return {
        text: titleBeforeUrl(text, embedded) || sourceHost(embedded),
        url: embedded,
      };
    }
    const match = extra.find((source) => source.citation === text);
    return match ? { text, url: match.url } : { text };
  });
  const shown = new Set(stored.map((item) => item.url));
  return [
    ...stored,
    ...extra.filter((source) => !shown.has(source.url))
      .map((source) => ({ text: source.title, url: source.url })),
  ];
}

function row(
  entry: CitationEntry,
  known: readonly ResolvedLink[],
  field: string,
  label: string,
  value: string | number,
  display: string = String(value),
): FieldCitationRow {
  const url = fieldUrl(entry, field, value);
  const discrepancy = fieldDiscrepancy(entry, field, value);
  return {
    field,
    label,
    value: display,
    ...(url
      ? { link: link(url, known.find((item) => item.url === url)?.title) }
      : {}),
    ...(discrepancy ? { discrepancy } : {}),
  };
}

/** Every stored deal field with its URL, or no link when none is recorded. */
export function dealFieldCitations(
  acq: VerifiedAcquisition,
): FieldCitationRow[] {
  const entry = dealCitations(acq.id);
  const links = dealLinks(acq);
  const add = (
    field: string,
    label: string,
    value: string | number | undefined,
    display?: string,
  ) =>
    value === undefined
      ? []
      : [row(entry, links, field, label, value, display)];
  return [
    ...add("parties", "Parties", partiesValue(acq)),
    ...add("dealType", "Transaction type", acq.dealType),
    ...add(
      "announcedDate",
      "Announced",
      acq.announcedDate,
      formatDealDate(acq.announcedDate),
    ),
    ...add(
      "closedDate",
      "Closed",
      acq.closedDate,
      acq.closedDate && formatDealDate(acq.closedDate),
    ),
    ...add(
      "dealValue",
      "Deal value",
      acq.dealValue,
      acq.dealValue === undefined ? undefined : money(acq.dealValue),
    ),
    ...add("dealValueNote", "Value note", acq.dealValueNote),
    ...add("dealStructure", "Structure", acq.dealStructure),
    ...add("earnoutComponent", "Earnout", acq.earnoutComponent),
    ...add(
      "preDealValuation",
      "Pre-deal valuation",
      acq.preDealValuation,
      acq.preDealValuation === undefined
        ? undefined
        : money(acq.preDealValuation),
    ),
    ...add("strategicRationale", "Strategic rationale", acq.strategicRationale),
  ];
}

/** Every stored company field with its URL, or no link when none is recorded. */
export function companyFieldCitations(company: DealTarget): FieldCitationRow[] {
  const entry = companyCitations(company.id);
  const links = companyLinks(company, []);
  const add = (
    field: string,
    label: string,
    value: string | number | undefined,
    display?: string,
  ) =>
    value === undefined
      ? []
      : [row(entry, links, field, label, value, display)];
  return [
    ...add("name", "Name", company.name),
    ...add("description", "Description", company.description),
    ...add("sector", "Sector", company.sector),
    ...add(
      "evidenceClass",
      "Evidence class",
      company.evidenceClass,
      company.evidenceClass?.replaceAll("_", " "),
    ),
    ...add("stage", "Stage", company.stage),
    ...add("founded", "Founded", company.founded),
    ...add("hq", "Headquarters", company.hq),
    ...add(
      "totalFunding",
      "Total funding",
      company.totalFunding,
      company.totalFunding === undefined ? undefined : money(
        company.totalFunding,
        ledgerBasisLabel(company.id, "totalFunding"),
      ),
    ),
    ...add(
      "lastKnownValuation",
      "Last known valuation",
      company.lastKnownValuation,
      BASIS_LEDGER_ONLY,
    ),
    ...add(
      "portfolioFunds",
      "Portfolio funds",
      company.portfolioFunds?.join(", "),
    ),
    ...add(
      "portfolioInitialInvestment",
      "First fund investment",
      company.portfolioInitialInvestment,
      company.portfolioInitialInvestment &&
        formatDealDate(company.portfolioInitialInvestment),
    ),
  ];
}

/** Field-level citation ledger for one dossier. */
export function buildFieldCitationLedger(
  { acquisition, target }: DealDetail,
  acquisitions: readonly VerifiedAcquisition[],
): FieldCitationLedger {
  const dealFields = dealFieldCitations(acquisition);
  const companyFields = companyFieldCitations(target);
  const all = [...dealFields, ...companyFields];
  const linked = all.filter((item) => item.link).length;
  const differing = all.filter((item) => item.discrepancy).length;
  const differs = differing === 0
    ? ""
    : ` ${differing} ${
      differing === 1 ? "field differs" : "fields differ"
    } from a public source.`;
  return {
    dealLinks: dealLinks(acquisition),
    companyLinks: companyLinks(target, acquisitions),
    dealFields,
    companyFields,
    dealUnresolved: dealCitations(acquisition.id).unresolved,
    companyUnresolved: companyCitations(target.id).unresolved,
    summary:
      `${linked} of ${all.length} fields have a direct source URL.${differs}`,
  };
}
