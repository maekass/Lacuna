/**
 * Five deterministic swarms around the acquisition gateway. They read and
 * request evidence only through their own capability and never change policy.
 */

import {
  MAX_TEXT_CHARS,
  type TextInput,
} from "@/lib/ai/orchestration/modalities";
import {
  type AcquisitionRequest,
  acquisitionRequestSchema,
  type Assertion,
  type EvidenceRecord,
  PRIORITIES,
  type Swarm,
} from "./contracts";
import { AcquisitionError } from "./errors";
import type { AgentGateway, Gateway } from "./gateway";
import { fieldCoverage, isFresh, reconcile } from "./governance";
import {
  type AcquisitionStore,
  GENESIS_HASH,
  type LearningRecord,
  type LedgerEvent,
} from "./ledger";
import { assessMission } from "./mission";
import { drainQueue, type QueueItem, type QueueOutcome } from "./queue";
import { isolateUntrusted, sha256 } from "./security";
import { resolveSource } from "./sources";
import { reviewFile } from "./supervisionRules.mjs";

export interface Claim {
  subject: string;
  field: Assertion["field"];
  value: string;
  origin: "clinical" | "scientific" | "financial" | "model_output";
}

export interface ClaimReview {
  claim: Claim;
  verdict: "supported" | "contradicted" | "unsupported";
  evidence: string[];
}

/** Swarm 1: compare claims with acquired evidence. */
export function reviewClaims(
  claims: readonly Claim[],
  records: readonly EvidenceRecord[],
  now: number,
): ClaimReview[] {
  const usable = records.filter((r) =>
    isFresh(r, now) && r.verificationStatus !== "quarantined" &&
    r.verificationStatus !== "rejected"
  );
  return claims.map((claim) => {
    const matches = usable.flatMap((r) =>
      r.assertions
        .filter((a) =>
          a.subject.toLowerCase() === claim.subject.toLowerCase() &&
          a.field === claim.field &&
          a.status !== "quarantined" && a.status !== "rejected" &&
          a.kind === "observed_fact"
        )
        .map((a) => ({ r, a }))
    );
    const agree = matches.filter(({ a }) =>
      a.value.toLowerCase() === claim.value.toLowerCase()
    );
    const conflicted = records.some((r) =>
      r.assertions.some((a) =>
        a.subject.toLowerCase() === claim.subject.toLowerCase() &&
        a.field === claim.field && a.conflictsWith.length > 0
      )
    );
    if (conflicted || (matches.length && !agree.length)) {
      return {
        claim,
        verdict: "contradicted",
        evidence: matches.map(({ r }) => r.id),
      };
    }
    const corroborated = agree.filter(({ a }) =>
      a.status === "corroborated" || a.status === "verified"
    );
    if (!corroborated.length) {
      return {
        claim,
        verdict: "unsupported",
        evidence: agree.map(({ r }) => r.id),
      };
    }
    return {
      claim,
      verdict: "supported",
      evidence: corroborated.map(({ r }) => r.id),
    };
  });
}

export interface Advisory {
  recommended: {
    requestId: string;
    priority: number;
    channel: "official" | "brightdata";
    reason: string;
  }[];
  deferred: { requestId: string; reason: string }[];
  gaps: string[];
}

/** Swarm 2: advise on source choice, priorities and credit allocation. */
export function advise(
  requests: readonly AcquisitionRequest[],
  records: readonly EvidenceRecord[],
  availableCredits: number,
  now: number,
): Advisory {
  const recommended: Advisory["recommended"] = [];
  const deferred: Advisory["deferred"] = [];
  const parsed = requests.flatMap((r) => {
    const p = acquisitionRequestSchema.safeParse(r);
    if (!p.success) {
      deferred.push({
        requestId: String(r.id ?? "unknown"),
        reason: "Request is invalid",
      });
    }
    return p.success ? [p.data] : [];
  }).sort((a, b) => PRIORITIES[a.priority] - PRIORITIES[b.priority]);
  const seen = new Set<string>();
  let remaining = Math.max(0, availableCredits);
  for (const r of parsed) {
    let source;
    try {
      source = resolveSource(r.url);
    } catch {
      deferred.push({ requestId: r.id, reason: "Source is not allowlisted" });
      continue;
    }
    const channel = r.channel === "brightdata" ||
        (r.channel === "auto" && !source.policy.directApi)
      ? "brightdata"
      : "official";
    const identity = `${channel}|${source.canonicalUrl}`;
    if (seen.has(identity)) {
      deferred.push({ requestId: r.id, reason: "Duplicates another request" });
      continue;
    }
    seen.add(identity);
    const cached = records.some((e) =>
      e.canonicalUrl === source.canonicalUrl && isFresh(e, now) &&
      (e.acquisitionMethod === "official_api") === (channel === "official")
    );
    if (channel === "brightdata" && !cached) {
      if (!r.gap) {
        deferred.push({
          requestId: r.id,
          reason: "No documented acquisition gap",
        });
        continue;
      }
      if (remaining < 1) {
        deferred.push({ requestId: r.id, reason: "No credits available" });
        continue;
      }
      remaining -= 1;
    }
    recommended.push({
      requestId: r.id,
      priority: PRIORITIES[r.priority],
      channel,
      reason: cached
        ? "Fresh evidence is cached"
        : channel === "official"
        ? "Official interface"
        : `Gap: ${r.gap?.reason}`,
    });
  }
  const gaps = [
    ...fieldCoverage("clinical", records, now).missing.map((f) =>
      `clinical:${f}`
    ),
    ...fieldCoverage("investment", records, now).missing.map((f) =>
      `investment:${f}`
    ),
  ];
  return { recommended, deferred, gaps };
}

/** Swarm 3: derive the next versioned learning record from observed activity. */
export function dream(
  previous: LearningRecord | null,
  events: readonly LedgerEvent[],
  records: readonly EvidenceRecord[],
  now: number,
): LearningRecord {
  const findings: LearningRecord["findings"] = [];
  const tally = (items: string[]) => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
    return [...counts.entries()].filter(([, n]) => n >= 2).sort(([a], [b]) =>
      a.localeCompare(b)
    );
  };
  const reservations = new Map<string, string>();
  for (const e of events) {
    if (e.kind === "reservation") {
      reservations.set(
        String(e.detail.id),
        String(e.detail.sourceId ?? "unknown"),
      );
    }
  }
  const failures = events.filter((e) =>
    (e.kind === "outcome" || e.kind === "attempt") && e.detail.ok === false
  );
  for (
    const [code, count] of tally(
      failures.map((e) => String(e.detail.code ?? "unknown")),
    )
  ) {
    findings.push({
      kind: "recurring_error",
      subject: code,
      count,
      recommendation:
        "Investigate this repeated failure before scheduling more work",
    });
  }
  const bySource = failures.map((e) =>
    String(
      e.detail.sourceId ?? reservations.get(String(e.detail.id)) ?? "unknown",
    )
  );
  for (const [source, count] of tally(bySource)) {
    findings.push({
      kind: "failed_acquisition",
      subject: source,
      count,
      recommendation: "Review availability and the access path for this source",
    });
  }
  const paid = events.filter((e) =>
    e.kind === "reservation" && e.detail.attempt === 1
  ).map((e) => e.key.slice(0, 16));
  for (const [key, count] of tally(paid)) {
    findings.push({
      kind: "duplicated_research",
      subject: key,
      count,
      recommendation: "Reuse cached evidence for this repeated source",
    });
  }
  const stale = records.filter((r) =>
    r.verificationStatus === "verified" && !isFresh(r, now)
  );
  if (stale.length) {
    findings.push({
      kind: "stale_assumption",
      subject: "verified_records",
      count: stale.length,
      recommendation: "Refresh and re-verify expired verified evidence",
    });
  }
  const conflicts = records.filter((r) => r.conflictingEvidence.length).length;
  if (conflicts) {
    findings.push({
      kind: "conflicting_evidence",
      subject: "records",
      count: conflicts,
      recommendation: "Resolve conflicting evidence with a reviewer",
    });
  }
  const body = {
    version: (previous?.version ?? 0) + 1,
    createdAt: new Date(now).toISOString(),
    prevHash: previous?.hash ?? GENESIS_HASH,
    findings,
  };
  return { ...body, hash: sha256(JSON.stringify(body)) };
}

/** Swarm 4: review acquisition code changes. */
export function engineer(
  files: readonly { path: string; content: string | null }[],
) {
  return files.flatMap((file) => reviewFile(file));
}

/** Swarm 5: split requests into aligned and rejected. */
export function screenMission(
  requests: readonly AcquisitionRequest[],
  consumerHealthAuthorized = false,
) {
  const accepted: AcquisitionRequest[] = [];
  const rejected: { requestId: string; reason: string }[] = [];
  for (const request of requests) {
    const verdict = assessMission(request, consumerHealthAuthorized);
    if (verdict.aligned) accepted.push(request);
    else rejected.push({ requestId: request.id, reason: verdict.reason });
  }
  return { accepted, rejected };
}

/** Hand acquired evidence to the existing orchestration layer as isolated data. */
export function toMissionInputs(
  items: readonly { record: EvidenceRecord; content: string }[],
  now: number,
): TextInput[] {
  return items
    .filter(({ record }) =>
      isFresh(record, now) && record.verificationStatus !== "quarantined" &&
      record.verificationStatus !== "rejected"
    )
    .slice(0, 10)
    .map(({ record, content }) => ({
      id: record.id,
      modality: "text" as const,
      mediaType: "text/plain",
      text: isolateUntrusted(
        record.id,
        `Source: ${record.canonicalUrl}\nStatus: ${record.verificationStatus}\n${content}`
          .slice(0, Math.floor(MAX_TEXT_CHARS / 2) - 500),
      ),
    }));
}

export interface SwarmCycle {
  rejected: { requestId: string; reason: string }[];
  advisory: Advisory;
  outcomes: QueueOutcome[];
  claims: ClaimReview[];
  engineering: ReturnType<typeof engineer>;
  learning: LearningRecord;
}

/** Run one bounded cycle across the five swarms. */
export async function runSwarmCycle(params: {
  gateway: Gateway;
  store: AcquisitionStore;
  requests: readonly (AcquisitionRequest & { swarm?: Swarm })[];
  claims?: readonly Claim[];
  changes?: readonly { path: string; content: string | null }[];
  creditCap: number;
  consumerHealthAuthorized?: boolean;
  now?: () => number;
}): Promise<SwarmCycle> {
  const now = params.now ?? Date.now;
  const handles = new Map<
    Swarm,
    { handle: AgentGateway; release: () => void }
  >();
  const handleFor = (swarm: Swarm) => {
    let entry = handles.get(swarm);
    if (!entry) {
      const cap = params.gateway.issue(`swarm-${swarm}`, swarm);
      entry = {
        handle: params.gateway.forAgent(cap),
        release: () => params.gateway.revoke(cap),
      };
      handles.set(swarm, entry);
    }
    return entry.handle;
  };
  try {
    const owners = new Map<string, Swarm>();
    const requests = params.requests.map(({ swarm, ...request }) => {
      if (owners.has(request.id)) {
        throw new AcquisitionError(
          "invalid_request",
          "Duplicate request id in cycle",
        );
      }
      owners.set(request.id, swarm ?? "scientific_review");
      return request as AcquisitionRequest;
    });
    const mission = screenMission(
      requests,
      params.consumerHealthAuthorized === true,
    );
    const before = await handleFor("strategic_advisory").records();
    const advisory = advise(mission.accepted, before, params.creditCap, now());
    const chosen = new Set(advisory.recommended.map((r) => r.requestId));
    // Send refused targets through the gateway so they are logged as incidents.
    for (const d of advisory.deferred) {
      if (
        d.reason === "Source is not allowlisted" ||
        d.reason === "Request is invalid"
      ) {
        chosen.add(d.requestId);
      }
    }
    const queue: QueueItem[] = mission.accepted
      .filter((r) => chosen.has(r.id))
      .map((r) => ({
        gateway: handleFor(owners.get(r.id) ?? "scientific_review"),
        request: r,
      }));
    const outcomes = await drainQueue(queue, params.creditCap);

    const stored = await handleFor("scientific_review").records();
    const reconciled = reconcile(stored, now());
    for (const [i, record] of reconciled.entries()) {
      if (JSON.stringify(record) !== JSON.stringify(stored[i])) {
        const content = await params.store.evidenceContent(record.id);
        if (content !== null) await params.store.saveEvidence(record, content);
      }
    }
    const claims = reviewClaims(params.claims ?? [], reconciled, now());
    const engineering = engineer(params.changes ?? []);
    const events = await params.store.events(now() - 30 * 86_400_000);
    const learning = dream(
      await params.store.latestLearning(),
      events,
      reconciled,
      now(),
    );
    await params.store.appendLearning(learning);
    return {
      rejected: mission.rejected,
      advisory,
      outcomes,
      claims,
      engineering,
      learning,
    };
  } finally {
    for (const { release } of handles.values()) release();
  }
}
