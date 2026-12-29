/** Daily assurance summary over the acquisition ledger. */

import { monthKey } from "./budget";
import type { EvidenceRecord } from "./contracts";
import { toAcquisitionError } from "./errors";
import { checkProvenance, isFresh, isUsable, reconcile } from "./governance";
import type { AcquisitionStore, LedgerEvent } from "./ledger";
import { SECURITY_CODES } from "./routing";

const SECURITY_INCIDENTS = new Set([...SECURITY_CODES, "missing_credentials"]);

function countCodes(events: readonly LedgerEvent[]): Record<string, number> {
  return events.reduce<Record<string, number>>((acc, e) => {
    const code = String(e.detail.code ?? "unknown");
    acc[code] = (acc[code] ?? 0) + 1;
    return acc;
  }, {});
}

export interface AssuranceInput {
  now: number;
  windowMs?: number;
  entitlement: {
    leftCredits: number;
    available: number;
    allowance: number;
    consumed: number;
  } | { error: string };
}

/** Build the daily assurance report. */
export async function buildAssuranceReport(
  store: AcquisitionStore,
  input: AssuranceInput,
) {
  // Overlaps daily runs so a late schedule cannot hide activity.
  const since = input.now - (input.windowMs ?? 36 * 3_600_000);
  const recent = await store.events(since);
  const unreadable = (error: unknown): never[] => {
    if (toAcquisitionError(error).code === "provenance_incomplete") return [];
    throw error;
  };
  const raw = (await store.listEvidence(since).catch(unreadable)).filter((r) =>
    !r.flags.includes("benchmark_sample")
  );
  const latest = new Map<string, EvidenceRecord>();
  for (const r of raw) {
    const key = `${r.acquisitionMethod}|${r.canonicalUrl}`;
    const held = latest.get(key);
    if (!held || held.retrievedAt < r.retrievedAt) latest.set(key, r);
  }
  const records = reconcile([...latest.values()], input.now);
  const control = await store.control();
  const of = (kind: string) => recent.filter((e) => e.kind === kind);

  const reservations = of("reservation");
  const outcomes = of("outcome");
  const official = of("attempt");
  const hits = of("cache_hit");
  const deduped = of("deduplicated");
  const fresh = reservations.length + official.length;
  const served = hits.length + deduped.length;
  const conserved =
    [...hits, ...deduped].filter((e) =>
      e.detail.method === "brightdata_fetch_api"
    ).length;

  const integrity = await store.audit();
  for (const record of records) {
    try {
      checkProvenance(record, await store.evidenceContent(record.id));
    } catch {
      integrity.push(`Content hash or provenance mismatch for ${record.id}`);
    }
  }

  const live = records.filter((r) => isFresh(r, input.now));
  const all = live.flatMap((r) => r.assertions);
  const assertions = live.filter((r) => isUsable(r)).flatMap((r) =>
    r.assertions
  );
  const failed = all.filter((a) =>
    a.status === "quarantined" || a.status === "rejected"
  );
  const stale = records.filter((r) => !isFresh(r, input.now));
  const conflicting = live.filter((r) =>
    isUsable(r) &&
    r.assertions.some((a) =>
      a.status === "quarantined" && a.conflictsWith.length
    )
  );
  const incidents = of("incident").filter((e) => SECURITY_INCIDENTS.has(e.key));
  const material = (domain: string, status?: string) =>
    assertions.filter((a) =>
      a.domain === domain && a.material && a.kind === "observed_fact" &&
      a.status !== "quarantined" && a.status !== "rejected" &&
      (!status || a.status === status)
    ).length;
  const monthStart = Date.parse(`${monthKey(input.now)}-01T00:00:00Z`);
  const unsettled = await store.unsettledReservations();
  const learning = await store.latestLearning().catch((error: unknown) => {
    if (toAcquisitionError(error).code === "provenance_incomplete") {
      return null;
    }
    throw error;
  });

  const remediation: string[] = [];
  if (control.killed) {
    remediation.push(
      `Kill switch engaged: ${control.killReason ?? "unspecified"}`,
    );
  }
  if (control.circuitOpenUntil > input.now) {
    remediation.push("Provider circuit breaker is open");
  }
  if ("error" in input.entitlement) {
    remediation.push(`Entitlement not established: ${input.entitlement.error}`);
  }
  if (incidents.length) {
    remediation.push(`${incidents.length} security incident(s) need review`);
  }
  if (conflicting.length) {
    remediation.push(
      `${conflicting.length} record(s) have conflicting evidence`,
    );
  }
  if (integrity.length) remediation.push(...integrity);
  const pendingReview =
    assertions.filter((a) => a.status === "corroborated" && a.material)
      .length;
  if (unsettled) {
    remediation.push(`${unsettled} reservation(s) are unsettled`);
  }
  if (pendingReview) {
    remediation.push(
      `${pendingReview} corroborated material assertion(s) await a reviewer`,
    );
  }

  return {
    generatedAt: new Date(input.now).toISOString(),
    windowStart: new Date(since).toISOString(),
    entitlement: input.entitlement,
    attempts: { brightdata: reservations.length, official: official.length },
    creditsReserved: reservations.reduce((n, e) => n + e.credits, 0),
    successes: {
      brightdata: outcomes.filter((e) => e.detail.ok === true).length,
      official: official.filter((e) => e.detail.ok === true).length,
    },
    failures: countCodes(
      [...outcomes, ...official].filter((e) => e.detail.ok === false),
    ),
    refusals: countCodes([
      ...of("refusal"),
      ...of("incident").filter((e) => !SECURITY_INCIDENTS.has(e.key)),
    ]),
    cache: {
      hits: hits.length,
      deduplicated: deduped.length,
      hitRate: served + fresh ? served / (served + fresh) : null,
      creditsConserved: conserved,
    },
    alerts: (await store.events(monthStart, "alert")).map((e) => e.key),
    failedVerification: failed.length,
    staleRecords: stale.length,
    conflictingEvidence: conflicting.length,
    dataIntegrity: integrity,
    securityIncidents: incidents.map((e) => ({
      code: e.key,
      at: new Date(e.at).toISOString(),
    })),
    materiality: {
      clinicalAssertions: material("clinical"),
      investmentAssertions: material("investment"),
      verifiedAssertions: material("clinical", "verified") +
        material("investment", "verified"),
      highPriorityRecords: live.filter((r) => r.priority <= 3).length,
    },
    learning: learning
      ? { version: learning.version, findings: learning.findings }
      : null,
    healthy: integrity.length === 0 && !control.killed &&
      (!("error" in input.entitlement) ||
        input.entitlement.error === "disabled"),
    openRemediation: remediation,
    paidSpendAuthorizedUsd: 0,
  };
}

export type AssuranceReport = Awaited<ReturnType<typeof buildAssuranceReport>>;

/** Render the report for a workflow summary. */
export function renderAssurance(report: AssuranceReport): string {
  const ent = "error" in report.entitlement
    ? `unknown (${report.entitlement.error})`
    : `${report.entitlement.leftCredits} provider credits left, ${report.entitlement.available} usable now`;
  const rate = report.cache.hitRate === null
    ? "no activity"
    : `${(report.cache.hitRate * 100).toFixed(1)}%`;
  const list = (m: Record<string, number>) =>
    Object.entries(m).map(([k, n]) => `${k} ${n}`).join(", ") || "none";
  return [
    "## Acquisition assurance",
    "",
    `- Remaining free credits: ${ent}`,
    `- Attempts: ${report.attempts.brightdata} Bright Data, ${report.attempts.official} official`,
    `- Successes: ${report.successes.brightdata} Bright Data, ${report.successes.official} official`,
    `- Failures: ${list(report.failures)}`,
    `- Refused before acquisition: ${list(report.refusals)}`,
    `- Cache: ${report.cache.hits} hits, ${report.cache.deduplicated} deduplicated (${rate}), ${report.cache.creditsConserved} credits conserved`,
    `- Budget alerts: ${report.alerts.join(", ") || "none"}`,
    `- Failed verification: ${report.failedVerification}`,
    `- Stale records: ${report.staleRecords}`,
    `- Conflicting evidence: ${report.conflictingEvidence}`,
    `- Data integrity failures: ${report.dataIntegrity.length}`,
    `- Security incidents: ${report.securityIncidents.length}`,
    `- Material assertions: ${report.materiality.clinicalAssertions} clinical, ${report.materiality.investmentAssertions} investment (${report.materiality.verifiedAssertions} verified)`,
    `- Learning: ${
      report.learning
        ? `v${report.learning.version}, ${report.learning.findings.length} finding(s)`
        : "none"
    }`,
    "",
    "### Open remediation",
    "",
    ...(report.openRemediation.length
      ? report.openRemediation.map((r) => `- ${r}`)
      : ["- none"]),
    "",
  ].join("\n");
}
