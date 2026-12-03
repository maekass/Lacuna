/**
 * A citation string can name a filing, a wire, or a press outlet.
 * That classification is not an author relationship. SEC hosting of an
 * issuer filing is still that issuer's disclosure.
 */

export interface CitationParties {
  readonly acquirerName?: string;
  readonly targetName?: string;
}

export type CitationOrigin =
  | "independent"
  | "party"
  | "wire"
  | "filing_host"
  | "unknown";

const GENERIC_NAME_TOKENS = new Set([
  "and",
  "company",
  "companies",
  "corp",
  "global",
  "group",
  "health",
  "healthcare",
  "inc",
  "labs",
  "medical",
  "pharma",
  "pharmaceutical",
  "science",
  "sciences",
  "the",
  "therapeutics",
]);

const INDEPENDENT_PRESS =
  /\b(fierce(?:healthcare|biotech|pharma)?|techcrunch|reuters|bloomberg|axios|forbes|endpoints|financial times|wall street journal|biopharma dive|medtech dive|stat news)\b/i;

const WIRE =
  /\b(business\s*wire|globe\s*newswire|pr\s*newswire|accesswire|nasdaq press release)\b/i;

const FILING = /\b(8-k|10-k|10-q|sec edgar|s-4|merger proxy|form 8)\b/i;

const INDEPENDENT_HOSTS = [
  "fiercehealthcare.com",
  "fiercebiotech.com",
  "fiercepharma.com",
  "techcrunch.com",
  "reuters.com",
  "bloomberg.com",
  "axios.com",
  "forbes.com",
  "ft.com",
  "nytimes.com",
  "wsj.com",
  "endpoints.news",
  "biopharmadive.com",
  "medtechdive.com",
  "statnews.com",
];

const WIRE_HOSTS = [
  "businesswire.com",
  "globenewswire.com",
  "prnewswire.com",
  "accesswire.com",
  "nasdaq.com",
];

function words(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function distinctiveToken(name: string): string | null {
  const tokens = words(name).split(/\s+/).filter((token) =>
    token.length >= 4 && !GENERIC_NAME_TOKENS.has(token)
  );
  if (tokens.length === 0) return null;
  return [...tokens].sort((a, b) => b.length - a.length)[0] ?? null;
}

function citesParty(citation: string, name: string | undefined): boolean {
  if (!name) return false;
  const token = distinctiveToken(name);
  if (!token) return false;
  return ` ${words(citation)} `.includes(` ${token} `);
}

function hostname(citation: string): string | null {
  const match = citation.match(/https?:\/\/[^\s)]+/i);
  if (!match?.[0]) return null;
  try {
    return new URL(match[0]).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
}

function hostIn(host: string | null, roots: readonly string[]): boolean {
  if (!host) return false;
  return roots.some((root) => host === root || host.endsWith(`.${root}`));
}

/**
 * Author class for one citation. `unknown` is not an independent author.
 * A recognized third-party outlet wins over a party name in the same string.
 */
export function citationOrigin(
  citation: string,
  parties: CitationParties = {},
): CitationOrigin {
  const host = hostname(citation);
  if (INDEPENDENT_PRESS.test(citation) || hostIn(host, INDEPENDENT_HOSTS)) {
    return "independent";
  }
  if (WIRE.test(citation) || hostIn(host, WIRE_HOSTS)) return "wire";
  if (
    citesParty(citation, parties.acquirerName) ||
    citesParty(citation, parties.targetName)
  ) {
    return "party";
  }
  if (
    FILING.test(citation) || host === "sec.gov" ||
    Boolean(host?.endsWith(".sec.gov"))
  ) {
    return "filing_host";
  }
  return "unknown";
}

/** True only for a recognized author other than the transaction parties and their wires. */
export function isIndependentOrigin(origin: CitationOrigin): boolean {
  return origin === "independent";
}
