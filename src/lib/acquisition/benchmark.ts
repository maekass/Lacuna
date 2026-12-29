/** Compares official, Bright Data and combined acquisition on the same cases. */

import type { AcquisitionResult, Assertion, EvidenceRecord } from "./contracts";
import type { Gateway } from "./gateway";
import { isFresh, reconcile } from "./governance";
import { sourceById } from "./sources";

export type Configuration = "official_only" | "brightdata_only" | "combined";

export interface BenchmarkCase {
  id: string;
  subject: string;
  officialUrl: string;
  pageUrl: string;
  expected: { field: Assertion["field"]; value: string; material: boolean }[];
  reference: { source: string; asOf: string };
}

export interface Rate {
  numerator: number;
  denominator: number;
  value: number | null;
  interval95: [number, number] | null;
}

/** Proportion with a Wilson 95% interval. */
export function rate(numerator: number, denominator: number): Rate {
  if (denominator === 0) {
    return { numerator, denominator, value: null, interval95: null };
  }
  const p = numerator / denominator;
  const z = 1.96;
  const d = 1 + (z * z) / denominator;
  const c = (p + (z * z) / (2 * denominator)) / d;
  const h = (z *
    Math.sqrt(
      (p * (1 - p)) / denominator + (z * z) / (4 * denominator * denominator),
    )) / d;
  return {
    numerator,
    denominator,
    value: p,
    interval95: [Math.max(0, c - h), Math.min(1, c + h)],
  };
}

export interface Observation {
  caseId: string;
  results: AcquisitionResult[];
}

/** Score one configuration. */
export function scoreConfiguration(
  configuration: Configuration,
  cases: readonly BenchmarkCase[],
  observations: readonly Observation[],
  options: { now: number; creditCap: number },
) {
  let retrieved = 0;
  let covered = 0;
  let fieldHits = 0;
  let fieldTotal = 0;
  let materialHits = 0;
  let materialTotal = 0;
  let claimed = 0;
  let unsupported = 0;
  let accepted = 0;
  let falseAccepted = 0;
  let contradictions = 0;
  let conflictsExpected = 0;
  let freshCount = 0;
  let recordCount = 0;
  let cacheHits = 0;
  let requests = 0;
  let credits = 0;
  let acceptedRecords = 0;
  let acceptedMaterial = 0;
  let failures = 0;
  const latencies: number[] = [];
  const fetchCounts = new Map<string, number>();

  for (const item of cases) {
    const obs = observations.find((o) => o.caseId === item.id);
    const results = obs?.results ?? [];
    let records: EvidenceRecord[] = [];
    for (const r of results) {
      requests += 1;
      credits += r.creditsSpent;
      latencies.push(r.latencyMs);
      if (!r.ok) {
        failures += 1;
        continue;
      }
      if (r.origin === "cache" || r.origin === "deduplicated") cacheHits += 1;
      if (r.attempts > 0) {
        const k = `${r.record.acquisitionMethod}|${r.record.canonicalUrl}`;
        fetchCounts.set(k, (fetchCounts.get(k) ?? 0) + 1);
      }
      records.push(r.record);
    }
    if (records.length) retrieved += 1;
    const sources = new Set(records.map((r) => r.sourceId));
    if ([...sources].some((s) => sourceById(s))) covered += sources.size;
    recordCount += records.length;
    freshCount += records.filter((r) => isFresh(r, options.now)).length;

    if (configuration === "combined") records = reconcile(records, options.now);
    const claims = records.flatMap((r) => r.assertions.map((a) => ({ r, a })))
      .filter(({ a }) =>
        a.subject === item.subject &&
        item.expected.some((e) => e.field === a.field)
      );
    const matches = (a: Assertion) =>
      item.expected.some((e) => e.field === a.field && e.value === a.value);
    const live = claims.filter(({ a }) =>
      a.status !== "quarantined" && a.status !== "rejected"
    );
    if (claims.some(({ a }) => !matches(a))) {
      conflictsExpected += 1;
      if (claims.some(({ a }) => !matches(a) && a.conflictsWith.length)) {
        contradictions += 1;
      }
    }
    claimed += live.length;
    unsupported += live.filter(({ a }) => !matches(a)).length;

    // Single channels accept their own extraction; combined accepts only agreement.
    const acceptedClaims = configuration === "combined"
      ? live.filter(({ a }) => a.status === "corroborated")
      : live;
    accepted += acceptedClaims.length;
    falseAccepted += acceptedClaims.filter(({ a }) => !matches(a)).length;
    acceptedRecords += new Set(
      acceptedClaims.filter(({ a }) => matches(a)).map(({ r }) => r.id),
    ).size;
    acceptedMaterial += new Set(
      acceptedClaims.filter(({ a }) =>
        item.expected.some((e) =>
          e.material && e.field === a.field && e.value === a.value
        )
      ).map(({ a }) => `${a.field}|${a.value}`),
    ).size;

    for (const e of item.expected) {
      const hit = acceptedClaims.some(({ a }) =>
        a.field === e.field && a.value === e.value
      );
      fieldTotal += 1;
      if (hit) fieldHits += 1;
      if (e.material) {
        materialTotal += 1;
        if (hit) materialHits += 1;
      }
    }
  }
  const fetches = [...fetchCounts.values()].reduce((a, b) => a + b, 0);
  const sorted = [...latencies].sort((a, b) => a - b);
  const per = (n: number) => (n ? credits / n : null);
  return {
    configuration,
    cases: cases.length,
    requests,
    failedRequests: failures,
    retrievalSuccess: rate(retrieved, cases.length),
    fieldAccuracy: rate(fieldHits, fieldTotal),
    materialAssertionAccuracy: rate(materialHits, materialTotal),
    sourceCoverage: rate(covered, cases.length * 2),
    evidenceFreshness: rate(freshCount, recordCount),
    unsupportedAssertionRate: rate(unsupported, claimed),
    falseVerificationRate: rate(falseAccepted, accepted),
    contradictionDetection: rate(contradictions, conflictsExpected),
    duplicateAcquisitionRate: rate(fetches - fetchCounts.size, fetches),
    cacheHitRate: rate(cacheHits, requests),
    creditsConsumed: credits,
    creditsPerVerifiedRecord: per(acceptedRecords),
    creditsPerVerifiedMaterialAssertion: per(acceptedMaterial),
    latencyMs: sorted.length
      ? {
        median: sorted[Math.floor(sorted.length / 2)],
        max: sorted[sorted.length - 1],
      }
      : null,
    budgetEnforced: credits <= options.creditCap,
  };
}

/** Run cases through one gateway. Passes the same case set for each configuration. */
export async function runConfiguration(
  configuration: Configuration,
  gateway: Gateway,
  cases: readonly BenchmarkCase[],
  passes = 2,
): Promise<Observation[]> {
  const capability = gateway.issue("benchmark", "scientific_review");
  const agent = gateway.forAgent(capability);
  const request = (
    item: BenchmarkCase,
    channel: "official" | "brightdata",
  ) => ({
    id: `${item.id}.${channel}`,
    url: channel === "official" ? item.officialUrl : item.pageUrl,
    priority: "evaluation_benchmark" as const,
    objective: "model_evaluation" as const,
    materiality: `Acquisition benchmark case ${item.id}`,
    channel,
    ...(channel === "brightdata"
      ? {
        gap: {
          reason: "independent_reconciliation" as const,
          detail: "Benchmark reconciliation of an official record",
        },
      }
      : {}),
  });
  const observations = new Map<string, AcquisitionResult[]>(
    cases.map((c) => [c.id, []]),
  );
  try {
    for (let pass = 0; pass < passes; pass++) {
      for (const item of cases) {
        const list = observations.get(item.id)!;
        if (configuration !== "brightdata_only") {
          list.push(await agent.acquire(request(item, "official")));
        }
        if (configuration !== "official_only") {
          list.push(await agent.acquire(request(item, "brightdata")));
        }
      }
    }
  } finally {
    gateway.revoke(capability);
  }
  return [...observations].map(([caseId, results]) => ({ caseId, results }));
}

/** Keep evidence from the first pass while counting repeat traffic separately. */
export function scoreRuns(
  configuration: Configuration,
  cases: readonly BenchmarkCase[],
  observations: readonly Observation[],
  options: { now: number; creditCap: number },
) {
  const width = configuration === "combined" ? 2 : 1;
  const first = observations.map((o) => ({
    caseId: o.caseId,
    results: o.results.slice(0, width),
  }));
  const scored = scoreConfiguration(configuration, cases, first, options);
  const traffic = scoreConfiguration(
    configuration,
    cases,
    observations,
    options,
  );
  return {
    ...scored,
    repeatTraffic: {
      requests: traffic.requests,
      cacheHitRate: traffic.cacheHitRate,
      duplicateAcquisitionRate: traffic.duplicateAcquisitionRate,
      creditsConsumed: traffic.creditsConsumed,
      budgetEnforced: traffic.budgetEnforced,
    },
  };
}
