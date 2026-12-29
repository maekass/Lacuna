/** Compares official, Bright Data and combined acquisition on the same cases. */

import { wilsonConfidenceInterval } from "@/lib/fairness/statisticalMethods";
import type { AcquisitionResult, Assertion, EvidenceRecord } from "./contracts";
import type { Gateway } from "./gateway";
import { isFresh, normalizedValue } from "./governance";

export type Configuration = "official_only" | "brightdata_only" | "combined";

export interface BenchmarkCase {
  id: string;
  subject: string;
  officialUrl: string;
  pageUrl: string;
  expected: {
    field: Assertion["field"];
    value: string;
    material: boolean;
    kind?: Assertion["kind"];
  }[];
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
  return {
    numerator,
    denominator,
    value: numerator / denominator,
    interval95: wilsonConfidenceInterval(numerator, denominator),
  };
}

export interface Observation {
  caseId: string;
  results: AcquisitionResult[];
}

const claimKey = (a: { field: string; value: string; kind?: string }) =>
  `${a.field}|${normalizedValue(a.value)}|${a.kind ?? "observed_fact"}`;

function claimsOf(record: EvidenceRecord, item: BenchmarkCase): Assertion[] {
  return record.assertions.filter((a) =>
    a.subject === item.subject &&
    (a.kind === "observed_fact" || a.kind === "estimate") &&
    item.expected.some((e) => e.field === a.field)
  );
}

/** Latest date the source says it published or updated the content. */
function latestPublication(record: EvidenceRecord): string | null {
  const dates = [
    record.publicationDate,
    ...record.assertions.filter((a) => a.field === "publication_date")
      .flatMap((a) =>
        [...(a.context ?? "").matchAll(/posted (\d{4}-\d{2}(?:-\d{2})?)/g)]
          .map((m) => m[1])
      ),
  ].filter((d): d is string => Boolean(d)).sort();
  return dates.at(-1) ?? null;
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
  let disagreements = 0;
  let freshCount = 0;
  let recordCount = 0;
  let cacheHits = 0;
  let requests = 0;
  let credits = 0;
  let acceptedCases = 0;
  let failures = 0;
  const latencies: number[] = [];
  const fetchCounts = new Map<string, number>();

  for (const item of cases) {
    const results = observations.find((o) => o.caseId === item.id)?.results ??
      [];
    const records: EvidenceRecord[] = [];
    for (const r of results) {
      requests += 1;
      credits += r.creditsSpent;
      latencies.push(r.latencyMs);
      if (!r.ok) {
        failures += 1;
        continue;
      }
      if (r.origin !== "fresh") cacheHits += 1;
      if (r.attempts > 0) {
        const k = `${r.record.acquisitionMethod}|${r.record.canonicalUrl}`;
        fetchCounts.set(k, (fetchCounts.get(k) ?? 0) + 1);
      }
      recordCount += 1;
      const published = latestPublication(r.record);
      if (
        isFresh(r.record, options.now) && published &&
        Date.parse(r.record.retrievedAt) - Date.parse(published) <=
          365 * 86_400_000
      ) freshCount += 1;
      if (
        r.record.verificationStatus !== "quarantined" &&
        claimsOf(r.record, item).length
      ) {
        records.push(r.record);
      }
    }
    if (records.length) retrieved += 1;
    const channels = new Map<string, Set<string>>();
    for (const r of records) {
      channels.set(
        r.acquisitionMethod,
        new Set(claimsOf(r, item).map(claimKey)),
      );
    }
    covered += channels.size;

    const expected = new Set(item.expected.map(claimKey));
    const all = new Set([...channels.values()].flatMap((s) => [...s]));
    claimed += all.size;
    unsupported += [...all].filter((k) => !expected.has(k)).length;

    let kept = all;
    if (configuration === "combined") {
      const [a, b] = [...channels.values()];
      if (a && b) {
        for (const field of new Set(item.expected.map((e) => e.field))) {
          const side = (s: Set<string>) =>
            [...s].filter((k) => k.startsWith(`${field}|`)).sort().join(",");
          const x = side(a);
          const y = side(b);
          if (x && y && x !== y) {
            disagreements += 1;
            if (
              records.some((r) =>
                claimsOf(r, item).some((c) =>
                  c.field === field && c.conflictsWith.length > 0
                )
              )
            ) contradictions += 1;
          }
        }
        kept = new Set([...a].filter((k) => b.has(k)));
      } else kept = new Set();
    }
    accepted += kept.size;
    falseAccepted += [...kept].filter((k) => !expected.has(k)).length;
    let any = false;
    for (const e of item.expected) {
      const hit = kept.has(claimKey(e));
      fieldTotal += 1;
      if (hit) {
        fieldHits += 1;
        any = true;
      }
      if (e.material) {
        materialTotal += 1;
        if (hit) materialHits += 1;
      }
    }
    if (any) acceptedCases += 1;
  }
  const fetches = [...fetchCounts.values()].reduce((a, b) => a + b, 0);
  const sorted = [...latencies].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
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
    contradictionDetection: rate(contradictions, disagreements),
    duplicateAcquisitionRate: rate(fetches - fetchCounts.size, fetches),
    cacheHitRate: rate(cacheHits, requests),
    creditsConsumed: credits,
    creditsPerVerifiedRecord: per(acceptedCases),
    creditsPerVerifiedMaterialAssertion: per(materialHits),
    latencyMs: sorted.length
      ? {
        median: sorted.length % 2
          ? sorted[mid]
          : (sorted[mid - 1] + sorted[mid]) / 2,
        max: sorted[sorted.length - 1],
      }
      : null,
    budgetEnforced: credits <= options.creditCap,
  };
}

const STOPPING = new Set([
  "disabled",
  "kill_switch",
  "missing_credentials",
  "entitlement_unknown",
  "entitlement_exhausted",
  "paid_exposure",
  "daily_limit",
  "monthly_limit",
  "run_cap",
  "circuit_open",
  "ledger_unavailable",
]);

/** Run cases through one gateway. Passes the same case set for each configuration. */
export async function runConfiguration(
  configuration: Configuration,
  gateway: Gateway,
  cases: readonly BenchmarkCase[],
  passes = 2,
): Promise<Observation[]> {
  const capability = gateway.issue("benchmark", "scientific_review", 5);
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
  const channels: ("official" | "brightdata")[] = configuration === "combined"
    ? ["official", "brightdata"]
    : [configuration === "official_only" ? "official" : "brightdata"];
  const observations = new Map<string, AcquisitionResult[]>(
    cases.map((c) => [c.id, []]),
  );
  let stopped = false;
  try {
    for (let pass = 0; pass < passes; pass++) {
      for (const item of cases) {
        const list = observations.get(item.id) ?? [];
        for (const channel of channels) {
          if (channel === "brightdata" && stopped) {
            list.push({
              ok: false,
              requestId: `${item.id}.${channel}`,
              error: {
                code: "disabled",
                message: "Benchmark stopped after a provider refusal",
                retryable: false,
              },
              creditsSpent: 0,
              attempts: 0,
              latencyMs: 0,
            });
            continue;
          }
          const result = await agent.acquire(request(item, channel));
          if (
            channel === "brightdata" && !result.ok &&
            STOPPING.has(result.error.code)
          ) stopped = true;
          list.push(result);
        }
      }
    }
  } finally {
    gateway.revoke(capability);
  }
  // Read back reconciled conflicts for the first pass.
  const stored = new Map((await storedRecords(gateway)).map((r) => [r.id, r]));
  return [...observations].map(([caseId, results]) => ({
    caseId,
    results: results.map((r) =>
      r.ok ? { ...r, record: stored.get(r.record.id) ?? r.record } : r
    ),
  }));
}

async function storedRecords(gateway: Gateway): Promise<EvidenceRecord[]> {
  const capability = gateway.issue("benchmark-reader", "scientific_review");
  try {
    return await gateway.forAgent(capability).records();
  } finally {
    gateway.revoke(capability);
  }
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
    budgetEnforced: traffic.budgetEnforced,
    repeatFailures: traffic.failedRequests - scored.failedRequests,
    repeatTraffic: {
      requests: traffic.requests,
      cacheHitRate: traffic.cacheHitRate,
      duplicateAcquisitionRate: traffic.duplicateAcquisitionRate,
      creditsConsumed: traffic.creditsConsumed,
    },
  };
}
