/** Daily assurance summary over the acquisition ledger. */

import type { AcquisitionStore } from "./ledger";
import { verifyChain } from "./ledger";
import { isFresh } from "./governance";
import { sha256 } from "./security";

const SECURITY_INCIDENTS = new Set([
  "unsafe_url",
  "redirect_rejected",
  "unauthorized_agent",
  "access_restricted",
  "prompt_injection",
  "missing_credentials",
  "paid_exposure",
]);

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
  const since = input.now - (input.windowMs ?? 86_400_000);
  const all = await store.events(0);
  const recent = all.filter((e) => e.at >= since);
  const records = await store.listEvidence();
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

  const integrity: string[] = [];
  const broken = verifyChain(all);
  if (broken !== null) integrity.push(`Ledger chain breaks at ${broken}`);
  for (const record of records) {
    const content = await store.evidenceContent(record.id);
    if (content === null || sha256(content) !== record.contentHash) {
      integrity.push(`Content hash mismatch for ${record.id}`);
    }
  }

  const assertions = records.flatMap((r) =>
    r.assertions.map((a) => ({ r, a }))
  );
  const failed = assertions.filter(({ a }) =>
    a.status === "quarantined" || a.status === "rejected"
  );
  const stale = records.filter((r) => !isFresh(r, input.now));
  const conflicting = records.filter((r) => r.conflictingEvidence.length > 0);
  const incidents = of("incident").filter((e) => SECURITY_INCIDENTS.has(e.key));
  const material = (domain: string) =>
    assertions.filter(({ a }) => a.domain === domain && a.material).length;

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
    assertions.filter(({ a }) => a.status === "corroborated" && a.material)
      .length;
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
    failures: [...outcomes, ...official].filter((e) => e.detail.ok === false)
      .reduce<Record<string, number>>((acc, e) => {
        const code = String(e.detail.code ?? "unknown");
        acc[code] = (acc[code] ?? 0) + 1;
        return acc;
      }, {}),
    cache: {
      hits: hits.length,
      deduplicated: deduped.length,
      hitRate: served + fresh ? served / (served + fresh) : null,
      creditsConserved: conserved,
    },
    alerts: of("alert").map((e) => e.key),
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
      highPriorityRecords: records.filter((r) => r.priority <= 3).length,
    },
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
  return [
    "## Acquisition assurance",
    "",
    `- Remaining free credits: ${ent}`,
    `- Attempts: ${report.attempts.brightdata} Bright Data, ${report.attempts.official} official`,
    `- Successes: ${report.successes.brightdata} Bright Data, ${report.successes.official} official`,
    `- Cache: ${report.cache.hits} hits, ${report.cache.deduplicated} deduplicated (${rate}), ${report.cache.creditsConserved} credits conserved`,
    `- Budget alerts: ${report.alerts.join(", ") || "none"}`,
    `- Failed verification: ${report.failedVerification}`,
    `- Stale records: ${report.staleRecords}`,
    `- Conflicting evidence: ${report.conflictingEvidence}`,
    `- Data integrity failures: ${report.dataIntegrity.length}`,
    `- Security incidents: ${report.securityIncidents.length}`,
    `- Material assertions: ${report.materiality.clinicalAssertions} clinical, ${report.materiality.investmentAssertions} investment`,
    "",
    "### Open remediation",
    "",
    ...(report.openRemediation.length
      ? report.openRemediation.map((r) => `- ${r}`)
      : ["- none"]),
    "",
  ].join("\n");
}
