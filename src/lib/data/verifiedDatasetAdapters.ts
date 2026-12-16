/**
 * Adapters from verified public dataset (dataset.verified.json) for UI modules.
 * No mock companies or fabricated deal records.
 */

import type { VerifiedDerivedData } from "@/lib/data/verifiedDataHelpers";
import type { Acquisition, Company } from "@/lib/types";
import type {
  AcquiredCompany,
  Acquirer,
  AcquisitionRecord,
} from "@/lib/competitive/acquirerAnalysis";
import { calendarYear } from "@/lib/format/calendarDate";

/**
 * Map a catalog stage string onto the explorer's stage buckets.
 * An acquisition or license outcome is not a funding stage. Unrecognized
 * labels stay Unspecified — they are not stored as Series B.
 */
function mapStage(stage: string): Company["stage"] {
  const s = stage.toLowerCase()
    .replace(
      /majority stake acquired(?:\s+by\s+[^()]*)?(?:\s*\([^)]*\))?/g,
      " ",
    )
    .replace(/assets acquired(?:\s+by\s+[^()]*)?(?:\s*\([^)]*\))?/g, " ")
    .replace(/acquired(?:\s+by\s+[^()]*)?(?:\s*\([^)]*\))?/g, " ")
    .replace(/products licensed(?:\s+to\s+[^()]*)?(?:\s*\([^)]*\))?/g, " ")
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || s === "private") return "Unspecified";
  if (s.includes("series a")) return "Series A";
  if (s.includes("series b")) return "Series B";
  if (s.includes("series c")) return "Series C";
  if (s.includes("series d")) return "Series D";
  if (s.includes("series f")) return "Series F";
  if (
    s.includes("series e") || s.includes("series g") ||
    s.includes("late") || s.includes("pre-ipo")
  ) {
    return "Late Stage";
  }
  if (s.includes("public")) return "Public";
  if (s.includes("seed")) return "Seed";
  return "Unspecified";
}

function mapDealType(dealType: string): Acquisition["dealType"] {
  if (dealType === "Strategic Investment") return "Strategic Investment";
  if (dealType === "Partnership") return "Strategic Investment";
  if (dealType === "Asset Acquisition") return "Asset Acquisition";
  if (dealType === "License/Asset Acquisition") {
    return "License/Asset Acquisition";
  }
  return "Acquisition";
}

/** Companies for similarity / matrix views (no fabricated employee counts). */
export function getVerifiedCompaniesForAnalysis(
  data: VerifiedDerivedData,
): Company[] {
  return data.verifiedCompanies.map((c) => ({
    id: c.id,
    name: c.name,
    sector: c.sector as Company["sector"],
    stage: mapStage(c.stage),
    founded: c.founded,
    valuation: c.lastKnownValuation,
    hq: c.hq,
    description: c.description,
  }));
}

export function getVerifiedAcquisitionsForAnalysis(
  data: VerifiedDerivedData,
): Acquisition[] {
  return data.verifiedAcquisitions.map((d) => ({
    id: d.id,
    targetId: d.targetId,
    acquirerId: d.acquirerId,
    announcedDate: d.announcedDate,
    closedDate: d.closedDate,
    dealValue: d.dealValue,
    dealType: mapDealType(d.dealType),
    strategicRationale: d.strategicRationale,
  }));
}

function inferAcquirerType(name: string): Acquirer["type"] {
  const n = name.toLowerCase();
  if (n.includes("amazon") || n.includes("apple") || n.includes("google")) {
    return "strategic_tech";
  }
  if (n.includes("kkr") || n.includes("bain") || n.includes("blackstone")) {
    return "private_equity";
  }
  if (n.includes("united") || n.includes("cvs")) return "corporate_health";
  return "strategic_healthcare";
}

const EUROPE_HQ = [
  "uk",
  "england",
  "ireland",
  "scotland",
  "wales",
  "denmark",
  "spain",
  "finland",
  "belgium",
  "sweden",
  "switzerland",
  "hungary",
  "germany",
  "france",
  "netherlands",
  "norway",
  "austria",
  "italy",
  "portugal",
  "poland",
  "luxembourg",
  "iceland",
  "greece",
];

const ASIA_HQ = ["japan", "china", "korea", "india", "singapore"];

/** Places that are not the US, Europe, or Asia buckets in this taxonomy. */
const OTHER_HQ = [
  "canada",
  "australia",
  "israel",
  "mexico",
  "brazil",
  "nigeria",
  "kenya",
  "south africa",
];

function hqIncludes(hq: string, tokens: readonly string[]): boolean {
  return tokens.some((token) => {
    const pattern = new RegExp(
      `(?:^|[^a-z])${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:[^a-z]|$)`,
      "i",
    );
    return pattern.test(hq);
  });
}

/**
 * Coarse HQ bucket. Missing and unrecognized headquarters stay `unknown`.
 * They are not counted as the United States.
 */
function inferGeography(
  hq: string | undefined,
): AcquiredCompany["geography"] {
  if (!hq?.trim()) return "unknown";
  const h = hq.toLowerCase();
  if (hqIncludes(h, EUROPE_HQ)) return "eu";
  if (hqIncludes(h, ASIA_HQ)) return "asia";
  if (hqIncludes(h, OTHER_HQ)) return "unknown";
  if (
    /,\s*[a-z]{2}$/i.test(hq) || h.includes("united states") ||
    h.includes("usa")
  ) {
    return "us";
  }
  return "unknown";
}

/**
 * Funding-stage bucket for competitive charts.
 * An acquisition, license, or unrecognized label is `unspecified`.
 * It is not stored as Series B.
 */
function mapCompanyStage(stage: string): AcquiredCompany["stage"] {
  const s = stage.toLowerCase()
    .replace(
      /majority stake acquired(?:\s+by\s+[^()]*)?(?:\s*\([^)]*\))?/g,
      " ",
    )
    .replace(/assets acquired(?:\s+by\s+[^()]*)?(?:\s*\([^)]*\))?/g, " ")
    .replace(/select assets under agreement[\s\S]*/g, " ")
    .replace(/acquired(?:\s+by\s+[^()]*)?(?:\s*\([^)]*\))?/g, " ")
    .replace(/products licensed(?:\s+to\s+[^()]*)?(?:\s*\([^)]*\))?/g, " ")
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || s === "private") return "unspecified";
  if (s.includes("pre-seed") || s.includes("student")) return "pre_seed";
  if (s.includes("seed")) return "seed";
  if (s.includes("series a")) return "series_a";
  if (s.includes("series b")) return "series_b";
  if (s.includes("series c")) return "series_c";
  if (
    s.includes("series d") || s.includes("series e") ||
    s.includes("series f") || s.includes("series g") ||
    s.includes("late") || s.includes("pre-ipo")
  ) {
    return "series_d_plus";
  }
  if (s.includes("public")) return "public";
  return "unspecified";
}

/** Competitive analysis inputs derived only from verified acquisitions. */
export function getVerifiedCompetitiveAnalysisData(data: VerifiedDerivedData): {
  acquirers: Acquirer[];
  companies: AcquiredCompany[];
  acquisitions: AcquisitionRecord[];
} {
  const { verifiedAcquirers, verifiedAcquisitions, verifiedCompanies } = data;
  const acquirerIds = new Set<string>();
  for (const a of verifiedAcquirers) acquirerIds.add(a.id);
  for (const d of verifiedAcquisitions) acquirerIds.add(d.acquirerId);

  const acquirerRecordById = new Map(
    verifiedAcquirers.map((acquirer) => [acquirer.id, acquirer]),
  );
  const acquirerNameById = new Map<string, string>();
  for (const a of verifiedAcquirers) acquirerNameById.set(a.id, a.name);
  for (const c of verifiedCompanies) {
    if (!acquirerNameById.has(c.id)) acquirerNameById.set(c.id, c.name);
  }

  const acquirers: Acquirer[] = [...acquirerIds].map((id) => {
    const record = acquirerRecordById.get(id);
    const name = acquirerNameById.get(id) ?? id;
    return {
      id,
      name,
      type: inferAcquirerType(name),
      ...(record?.hq ? { headquarters: record.hq } : {}),
    };
  });

  const acquiredTargetIds = new Set(
    verifiedAcquisitions.map((d) => d.targetId),
  );

  const companies: AcquiredCompany[] = verifiedCompanies.flatMap((c) => {
    if (!acquiredTargetIds.has(c.id)) return [];
    const deal = verifiedAcquisitions.find((d) => d.targetId === c.id);
    const yearAcquired = deal ? calendarYear(deal.announcedDate) : null;
    if (!deal || yearAcquired === null) return [];
    const company: AcquiredCompany = {
      id: c.id,
      name: c.name,
      sector: c.sector,
      stage: mapCompanyStage(c.stage),
      yearAcquired,
      geography: inferGeography(c.hq),
      ...(c.founded === undefined ? {} : { yearFounded: c.founded }),
      ...(deal.dealValue === undefined
        ? {}
        : { acquisitionValue: deal.dealValue }),
    };
    return [company];
  });

  const acquisitions: AcquisitionRecord[] = verifiedAcquisitions.flatMap(
    (d) => {
      const year = calendarYear(d.announcedDate);
      const announcedOn = /^\d{4}-\d{2}-\d{2}/.test(d.announcedDate)
        ? d.announcedDate.slice(0, 10)
        : undefined;
      return year === null ? [] : [{
        acquirerId: d.acquirerId,
        companyId: d.targetId,
        year,
        ...(announcedOn ? { announcedOn } : {}),
        value: d.dealValue,
      }];
    },
  );

  return { acquirers, companies, acquisitions };
}

/** Network graph for honest network analysis (verified deals only). */
export function getVerifiedNetworkGraph(data: VerifiedDerivedData): {
  nodes: import("@/lib/network/networkStatistics").NetworkNode[];
  edges: import("@/lib/network/networkStatistics").NetworkEdge[];
} {
  const { acquirers, companies, acquisitions } =
    getVerifiedCompetitiveAnalysisData(data);
  const { verifiedAcquisitions } = data;
  const companyById = new Map(companies.map((c) => [c.id, c]));
  const acquirerById = new Map(acquirers.map((a) => [a.id, a]));

  const nodes: import("@/lib/network/networkStatistics").NetworkNode[] = [
    ...acquirers.map((a) => ({
      id: a.id,
      label: a.name,
      type: "acquirer" as const,
      sector: "Acquirer",
    })),
    ...companies.map((c) => ({
      id: c.id,
      label: c.name,
      type: "company" as const,
      sector: c.sector,
      valuation: c.acquisitionValue,
    })),
  ];

  const edges: import("@/lib/network/networkStatistics").NetworkEdge[] =
    acquisitions.map(
      (a) => {
        const dealType = companyById.has(a.companyId) &&
            verifiedAcquisitions.find((d) => d.targetId === a.companyId)
                ?.dealType ===
              "Strategic Investment"
          ? "partnership"
          : "acquisition";
        return {
          source: a.acquirerId,
          target: a.companyId,
          type: dealType as "acquisition" | "partnership",
          year: a.year,
          weight: a.value,
        };
      },
    );

  void acquirerById;
  return { nodes, edges };
}
