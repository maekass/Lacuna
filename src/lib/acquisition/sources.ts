/** Allowlisted evidence sources, ordered by evidence hierarchy. */

import { AcquisitionError } from "./errors";

export type SourceAuthority =
  | "regulator"
  | "registry"
  | "government"
  | "filing"
  | "literature"
  | "company";

export interface SourcePolicy {
  id: string;
  organization: string;
  hosts: readonly string[];
  pathPrefixes: readonly string[];
  authority: SourceAuthority;
  rank: number;
  /** True when the host is an official API that is fetched directly. */
  directApi: boolean;
  ttlHours: number;
  /** Per-host path and organization overrides inside one policy. */
  hostRules?: Readonly<
    Record<string, { paths: readonly string[]; organization?: string }>
  >;
}

export const SOURCE_POLICIES: readonly SourcePolicy[] = [
  {
    id: "openfda",
    organization: "U.S. Food and Drug Administration",
    hosts: ["api.fda.gov"],
    pathPrefixes: ["/drug/", "/device/"],
    authority: "regulator",
    rank: 1,
    directApi: true,
    ttlHours: 12,
  },
  {
    id: "fda-web",
    organization: "U.S. Food and Drug Administration",
    hosts: ["www.fda.gov", "www.accessdata.fda.gov"],
    pathPrefixes: ["/"],
    authority: "regulator",
    rank: 1,
    directApi: false,
    ttlHours: 12,
  },
  {
    id: "clinicaltrials-api",
    organization: "U.S. National Library of Medicine",
    hosts: ["clinicaltrials.gov"],
    pathPrefixes: ["/api/v2/studies"],
    authority: "registry",
    rank: 2,
    directApi: true,
    ttlHours: 12,
  },
  {
    id: "clinicaltrials-web",
    organization: "U.S. National Library of Medicine",
    hosts: ["clinicaltrials.gov"],
    pathPrefixes: ["/study/"],
    authority: "registry",
    rank: 2,
    directApi: false,
    ttlHours: 12,
  },
  {
    id: "sec-api",
    organization: "U.S. Securities and Exchange Commission",
    hosts: ["data.sec.gov", "efts.sec.gov"],
    pathPrefixes: [
      "/submissions/",
      "/api/xbrl/companyconcept/",
      "/LATEST/search-index",
    ],
    authority: "filing",
    rank: 3,
    directApi: true,
    ttlHours: 12,
  },
  {
    id: "sec-archives",
    organization: "U.S. Securities and Exchange Commission",
    hosts: ["www.sec.gov"],
    pathPrefixes: ["/Archives/edgar/data/"],
    authority: "filing",
    rank: 3,
    directApi: true,
    ttlHours: 24,
  },
  {
    id: "cms-api",
    organization: "Centers for Medicare & Medicaid Services",
    hosts: ["data.cms.gov", "data.medicaid.gov", "api.coverage.cms.gov"],
    pathPrefixes: [
      "/data-api/",
      "/api/",
      "/v1/",
      "/dataset/",
      "/data.json",
      "/provider-data/api/",
    ],
    authority: "government",
    rank: 4,
    directApi: true,
    ttlHours: 24,
  },
  {
    id: "cms-web",
    organization: "Centers for Medicare & Medicaid Services",
    hosts: ["www.cms.gov", "www.medicaid.gov"],
    pathPrefixes: ["/"],
    authority: "government",
    rank: 4,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "state-medicaid-ny",
    organization: "New York State Department of Health",
    hosts: ["www.health.ny.gov"],
    pathPrefixes: ["/health_care/medicaid/"],
    authority: "government",
    rank: 5,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "state-medicaid-ma",
    organization: "Massachusetts Executive Office of Health and Human Services",
    hosts: ["www.mass.gov"],
    pathPrefixes: [
      "/regulations/101-CMR-",
      "/info-details/masshealth",
      "/orgs/masshealth",
    ],
    authority: "government",
    rank: 5,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "state-medicaid-ca",
    organization: "California Department of Health Care Services",
    hosts: ["www.dhcs.ca.gov"],
    pathPrefixes: ["/services/"],
    authority: "government",
    rank: 5,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "nih",
    organization: "National Institutes of Health",
    hosts: ["www.nih.gov", "reporter.nih.gov", "www.cancer.gov"],
    pathPrefixes: ["/"],
    authority: "government",
    rank: 6,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "ncbi-api",
    organization: "National Center for Biotechnology Information",
    hosts: ["eutils.ncbi.nlm.nih.gov", "www.ncbi.nlm.nih.gov"],
    pathPrefixes: ["/entrez/eutils/", "/research/bionlp/"],
    hostRules: {
      "eutils.ncbi.nlm.nih.gov": { paths: ["/entrez/eutils/"] },
      "www.ncbi.nlm.nih.gov": { paths: ["/research/bionlp/"] },
    },
    authority: "literature",
    rank: 7,
    directApi: true,
    ttlHours: 24,
  },
  {
    id: "pubmed-web",
    organization: "U.S. National Library of Medicine",
    hosts: ["pubmed.ncbi.nlm.nih.gov", "pmc.ncbi.nlm.nih.gov"],
    pathPrefixes: ["/"],
    authority: "literature",
    rank: 7,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "europepmc-api",
    organization: "Europe PMC",
    hosts: ["www.ebi.ac.uk"],
    pathPrefixes: ["/europepmc/webservices/rest/"],
    authority: "literature",
    rank: 8,
    directApi: true,
    ttlHours: 24,
  },
  {
    id: "regulatory-decisions",
    organization: "U.S. Federal Government",
    hosts: ["www.federalregister.gov", "hts.usitc.gov", "www.whitehouse.gov"],
    pathPrefixes: [
      "/documents/",
      "/api/",
      "/reststop/",
      "/presidential-actions/",
    ],
    hostRules: {
      "www.federalregister.gov": {
        paths: ["/documents/", "/api/"],
        organization: "Office of the Federal Register",
      },
      "hts.usitc.gov": {
        paths: ["/reststop/"],
        organization: "U.S. International Trade Commission",
      },
      "www.whitehouse.gov": {
        paths: [
          "/presidential-actions/",
          "/research/2026/05/savings-from-most-favored-nation-drug-pricing-policy/",
        ],
        organization: "Executive Office of the President",
      },
    },
    authority: "government",
    rank: 9,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "ema",
    organization: "European Medicines Agency",
    hosts: ["www.ema.europa.eu"],
    pathPrefixes: ["/en/"],
    authority: "regulator",
    rank: 9,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "uspto",
    organization: "U.S. Patent and Trademark Office",
    hosts: ["www.uspto.gov", "ppubs.uspto.gov"],
    pathPrefixes: ["/"],
    authority: "government",
    rank: 9,
    directApi: false,
    ttlHours: 24,
  },
  {
    id: "company-newsroom",
    organization: "Issuing company newsroom",
    hosts: [
      "www.hologic.com",
      "investors.gilead.com",
      "www.organon.com",
      "www.bayer.com",
      "www.reveal-genomics.com",
      "www.prnewswire.com",
    ],
    hostRules: {
      "www.hologic.com": {
        paths: ["/about/press-release/"],
        organization: "Hologic",
      },
      "investors.gilead.com": {
        paths: ["/news/"],
        organization: "Gilead Sciences",
      },
      "www.organon.com": { paths: ["/news/"], organization: "Organon" },
      "www.bayer.com": { paths: ["/media/"], organization: "Bayer" },
      "www.reveal-genomics.com": {
        paths: ["/press-releases/"],
        organization: "Reveal Genomics",
      },
      "www.prnewswire.com": {
        paths: [
          "/news-releases/kymathera-announces-80-million-series-b-financing-to-advance-k-1728-a-next-generation-pan-mutant-selective-pi3k-inhibitor-for-cancer-and-vascular-malformations-302899716.html",
        ],
        organization: "Kymathera (via PR Newswire)",
      },
    },
    pathPrefixes: [
      "/about/press-release/",
      "/news/",
      "/media/",
      "/press-releases/",
    ],
    authority: "company",
    rank: 10,
    directApi: false,
    ttlHours: 24,
  },
];

const RESTRICTED_PATH =
  /\/(login|signin|sign-in|account|my-account|portal|patient-portal|admin|wp-admin|secure|private|checkout|cart)(\/|$|\.|;|:|%|_)/i;

const CREDENTIAL_PARAM =
  /(token|secret|passw|api[_-]?key|signature|^key$|^auth|session|^sid$|^sig$|credential|bearer|otp|x-amz)/i;

export interface ResolvedSource {
  policy: SourcePolicy;
  canonicalUrl: string;
  host: string;
}

/** Remove tracking noise and order query parameters for stable cache keys. */
function canonicalize(url: URL): string {
  url.hash = "";
  const entries = [...url.searchParams.entries()]
    .filter(([name]) => !/^utm_|^(gclid|fbclid)$/i.test(name))
    .sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv));
  url.search = new URLSearchParams(entries).toString();
  return url.toString();
}

/**
 * Validate a URL and bind it to an allowlisted source. Only HTTPS on the
 * default port, with an exact host match and a permitted path, is accepted.
 */
export function resolveSource(raw: string): ResolvedSource {
  if (typeof raw !== "string" || raw.length > 2048) {
    throw new AcquisitionError("unsafe_url", "URL is missing or too long");
  }
  if (/[\s\\]/.test(raw) || /%2e%2e|%00|%2f|%5c/i.test(raw.split("?")[0])) {
    throw new AcquisitionError("unsafe_url", "URL contains unsafe characters");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new AcquisitionError("unsafe_url", "URL cannot be parsed");
  }
  if (url.protocol !== "https:") {
    throw new AcquisitionError("unsafe_url", "Only HTTPS URLs are accepted");
  }
  if (url.username || url.password) {
    throw new AcquisitionError("unsafe_url", "URLs may not carry credentials");
  }
  if (url.port !== "") {
    throw new AcquisitionError("unsafe_url", "Non-default ports are refused");
  }
  const host = url.hostname.toLowerCase();
  if (host.endsWith(".") || /^\[|^\d+(\.\d+){3}$/.test(host)) {
    throw new AcquisitionError("unsafe_url", "Host is not a named public site");
  }
  for (const name of url.searchParams.keys()) {
    if (CREDENTIAL_PARAM.test(name)) {
      throw new AcquisitionError(
        "unsafe_url",
        "URL carries a credential parameter",
      );
    }
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    throw new AcquisitionError("unsafe_url", "URL path cannot be decoded");
  }
  if (/[%\u0000-\u001f]/.test(decoded) || decoded.split("/").includes("..")) {
    throw new AcquisitionError("unsafe_url", "URL path is encoded unsafely");
  }
  if (RESTRICTED_PATH.test(decoded)) {
    throw new AcquisitionError(
      "access_restricted",
      "URL points at a restricted or account area",
    );
  }
  const policy = SOURCE_POLICIES.find((candidate) =>
    candidate.hosts.includes(host) &&
    (candidate.hostRules?.[host]?.paths ?? candidate.pathPrefixes).some(
      (prefix) => underPrefix(url.pathname, prefix),
    )
  );
  if (!policy) {
    throw new AcquisitionError(
      "source_not_allowed",
      "URL is outside the acquisition allowlist",
    );
  }
  return { policy, canonicalUrl: canonicalize(url), host };
}

function underPrefix(path: string, prefix: string): boolean {
  if (prefix.endsWith("/") || prefix.endsWith("-")) {
    return path.startsWith(prefix);
  }
  if (!path.startsWith(prefix)) return false;
  const next = path.charAt(prefix.length);
  return next === "" || next === "/" || next === "." || next === "-";
}

/** Organization that published an allowlisted URL. */
export function organizationOf(source: ResolvedSource): string {
  return source.policy.hostRules?.[source.host]?.organization ??
    source.policy.organization;
}

/**
 * The upstream origin two records would share. Records in one family are
 * views of the same publisher and cannot corroborate each other.
 */
export function originFamily(source: ResolvedSource): string {
  const { authority, id } = source.policy;
  if (authority === "filing" || authority === "company") return "issuer";
  if (authority === "literature") return "literature";
  if (id === "openfda" || id === "fda-web") return "fda";
  if (id.startsWith("clinicaltrials-")) return "clinicaltrials";
  if (id.startsWith("cms-")) return "cms";
  if (id === "regulatory-decisions") return source.host;
  return id;
}

/** Require a redirect target to stay on the same host and source policy. */
export function assertRedirect(
  from: ResolvedSource,
  target: string,
): ResolvedSource {
  if (!target.trim()) {
    throw new AcquisitionError("redirect_rejected", "Redirect has no target");
  }
  let resolved: ResolvedSource;
  try {
    resolved = resolveSource(new URL(target, from.canonicalUrl).toString());
  } catch {
    throw new AcquisitionError(
      "redirect_rejected",
      "Redirect left the allowlisted source",
    );
  }
  if (resolved.policy.id !== from.policy.id || resolved.host !== from.host) {
    throw new AcquisitionError(
      "redirect_rejected",
      "Redirect left the allowlisted source",
    );
  }
  return resolved;
}

/** Find a policy by id. */
export function sourceById(id: string): SourcePolicy | undefined {
  return SOURCE_POLICIES.find((policy) => policy.id === id);
}
