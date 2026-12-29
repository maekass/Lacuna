/**
 * Five deterministic swarms around the acquisition gateway. They read and
 * request evidence only through their own capability and never change policy.
 */

import { STANDING_INVARIANTS } from "@/lib/ai/orchestration/dream";
import {
  MAX_TEXT_CHARS,
  type TextInput,
} from "@/lib/ai/orchestration/modalities";
import { type BudgetDecision, priorityCeiling } from "./budget";
import {
  type AcquisitionRequest,
  acquisitionRequestSchema,
  type Assertion,
  type EvidenceRecord,
  PRIORITIES,
  type Swarm,
} from "./contracts";
import { AcquisitionError, toAcquisitionError } from "./errors";
import type { AgentGateway, Gateway } from "./gateway";
import {
  assertionKey,
  checkProvenance,
  comparableUnits,
  ESTIMATE_FIELDS,
  fieldCoverage,
  isFresh,
  isSingleValued,
  isUsable,
  reconcile,
  sameClaim,
} from "./governance";
import {
  type AcquisitionStore,
  GENESIS_HASH,
  learningHash,
  type LearningRecord,
  type LedgerEvent,
} from "./ledger";
import { assessMission } from "./mission";
import { drainQueue, type QueueItem, type QueueOutcome } from "./queue";
import { createReviewService } from "./review";
import {
  ACQUIRING_ROLES,
  channelOf,
  chooseMethod,
  ROLE_PRIORITY,
} from "./routing";
import {
  detectPromptInjection,
  isolateUntrusted,
  readableContent,
  sanitizeContent,
} from "./security";
import { resolveSource } from "./sources";
import { reviewFile } from "./supervisionRules.mjs";

export interface Claim {
  subject: string;
  field: Assertion["field"];
  value: string;
  unit?: string | null;
  metric?: string | null;
  origin: "clinical" | "scientific" | "financial" | "model_output";
}

export interface ClaimReview {
  claim: Claim;
  verdict:
    | "supported"
    | "corroborated"
    | "contradicted"
    | "conflicted"
    | "unsupported";
  evidence: string[];
  classifications: string[];
}

/** Swarm 1: compare claims with acquired evidence on subject, unit and scope. */
export function reviewClaims(
  claims: readonly Claim[],
  records: readonly EvidenceRecord[],
  now: number,
): ClaimReview[] {
  const usable = reconcile(records, now).filter((r) => isUsable(r, now));
  return claims.map((claim) => {
    const want = {
      subject: claim.subject,
      field: claim.field,
      metric: claim.metric ?? null,
      value: claim.value,
      unit: claim.unit ?? null,
    };
    const key = assertionKey(want);
    const candidates = usable.flatMap((r) =>
      r.assertions
        .filter((a) =>
          a.kind === "observed_fact" && a.status !== "rejected" &&
          (a.status !== "quarantined" || a.conflictsWith.length > 0) &&
          (claim.metric
            ? assertionKey(a) === key
            : assertionKey({ ...a, metric: null }) === key) &&
          (claim.origin !== "financial" || a.domain === "investment")
        )
        .map((a) => ({ r, a }))
    );
    let matches = candidates;
    if (!claim.metric && candidates.some(({ a }) => a.metric !== null)) {
      const named = new Set(
        candidates.filter(({ a }) => sameClaim(a, want)).map(({ a }) =>
          assertionKey(a)
        ),
      );
      // An omitted metric only matches when one metric carries the value.
      matches = named.size === 1
        ? candidates.filter(({ a }) => named.has(assertionKey(a)))
        : [];
    }
    type Hit = (typeof matches)[number];
    const verdict = (v: ClaimReview["verdict"], hits: Hit[]): ClaimReview => ({
      claim,
      verdict: v,
      evidence: hits.map(({ r, a }) => `${r.id}:${a.id}`),
      classifications: [
        ...new Set(hits.map(({ r }) => r.evidenceClassification)),
      ],
    });
    const conflicted = matches.filter(({ a }) => a.conflictsWith.length > 0);
    if (conflicted.length) return verdict("conflicted", conflicted);
    const agree = matches.filter(({ a }) => sameClaim(a, want));
    const verified = agree.filter(({ a }) => a.status === "verified");
    if (verified.length) return verdict("supported", verified);
    const corroborated = agree.filter(({ a }) => a.status === "corroborated");
    if (corroborated.length) return verdict("corroborated", corroborated);
    const contrary = matches.filter(({ a }) =>
      isSingleValued(want) && a.status === "verified" &&
      comparableUnits(a.unit, want.unit)
    );
    if (contrary.length) return verdict("contradicted", contrary);
    return verdict("unsupported", agree);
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

export interface AdvisoryContext {
  records: readonly EvidenceRecord[];
  availableCredits: number;
  budget?: BudgetDecision | null;
  providerEnabled?: boolean;
  cached?: ReadonlySet<string>;
  owners?: ReadonlyMap<string, Swarm>;
  highestPriority?: number;
  learning?: LearningRecord | null;
  now: number;
}

const GAP_FIELDS: Record<Assertion["domain"], readonly Assertion["field"][]> = {
  clinical: [
    "trial_phase",
    "trial_status",
    "primary_endpoint",
    "efficacy_result",
    "safety_finding",
    "regulatory_milestone",
    "precision_indication",
    "biomarker_validation",
  ],
  investment: [
    "public_filing",
    "financing_round",
    "deal_terms",
    "financial_position",
    "reimbursement_development",
  ],
};

/** Swarm 2: advise on source choice, priorities and credit allocation. */
export function advise(
  requests: readonly AcquisitionRequest[],
  ctx: AdvisoryContext,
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
  const failing = new Set(
    (ctx.learning?.findings ?? []).filter((f) =>
      f.kind === "failed_acquisition" && f.count >= 3
    ).map((f) => f.subject),
  );
  const seen = new Set<string>();
  let remaining = Math.max(0, ctx.availableCredits);
  let used = 0;
  for (const r of parsed) {
    const defer = (reason: string) =>
      deferred.push({ requestId: r.id, reason });
    const owner = ctx.owners?.get(r.id) ?? "scientific_review";
    let channel: "official" | "brightdata";
    let identity: string;
    let sourceId: string;
    try {
      if (!ACQUIRING_ROLES.has(owner)) {
        defer("Owner may not acquire evidence");
        continue;
      }
      const ceiling = ctx.highestPriority ?? ROLE_PRIORITY[owner];
      if (PRIORITIES[r.priority] < ceiling) {
        defer("Owner may not claim this priority");
        continue;
      }
      const source = resolveSource(r.url);
      const method = chooseMethod(r, source, owner);
      channel = method === "official_api" ? "official" : "brightdata";
      identity = `${method}|${source.canonicalUrl}`;
      sourceId = source.policy.id;
    } catch (error) {
      const failure = toAcquisitionError(error);
      defer(
        failure.code === "gap_not_documented" ||
          failure.code === "unauthorized_agent"
          ? failure.message
          : "Source is not allowlisted",
      );
      continue;
    }
    const priority = PRIORITIES[r.priority];
    const cached = ctx.cached?.has(r.id) ?? false;
    if (seen.has(identity)) {
      // The queue merges overlaps and records who shares the result.
      recommended.push({
        requestId: r.id,
        priority,
        channel,
        reason: "Shared with an earlier request",
      });
      continue;
    }
    if (channel === "brightdata" && ctx.providerEnabled === false) {
      defer("Bright Data acquisition is disabled");
      continue;
    }
    if (!cached && failing.has(sourceId) && priority >= 5) {
      defer("Source has failed repeatedly");
      continue;
    }
    if (channel === "brightdata" && !cached) {
      if (remaining < 1) {
        defer("No credits available");
        continue;
      }
      const b = ctx.budget;
      if (
        b && b.consumed + used + 1 >
          Math.ceil(b.allowance * priorityCeiling(priority))
      ) {
        defer("Budget is reserved for higher priorities");
        continue;
      }
      remaining -= 1;
      used += 1;
    }
    seen.add(identity);
    recommended.push({
      requestId: r.id,
      priority,
      channel,
      reason: cached
        ? "Fresh evidence is cached"
        : channel === "official"
        ? "Official interface"
        : `Gap: ${r.gap?.reason}`,
    });
  }
  const subjects = new Map<string, Assertion["domain"]>();
  for (const rec of ctx.records.filter((r) => isUsable(r, ctx.now))) {
    for (const a of rec.assertions) {
      if (a.kind !== "locator" && !subjects.has(`${a.domain}|${a.subject}`)) {
        subjects.set(`${a.domain}|${a.subject}`, a.domain);
      }
    }
  }
  const gaps: string[] = [];
  for (const [key, domain] of [...subjects].slice(0, 20)) {
    const subject = key.slice(domain.length + 1);
    const missing = fieldCoverage(domain, ctx.records, ctx.now, subject)
      .missing.filter((f) =>
        GAP_FIELDS[domain].includes(f) && !ESTIMATE_FIELDS.has(f)
      );
    if (missing.length) gaps.push(`${domain}:${subject}:${missing.join(",")}`);
  }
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
  const seenBefore = new Map(
    (previous?.findings ?? []).map((
      f,
    ) => [`${f.kind}|${f.subject}`, f.runs ?? 1]),
  );
  const add = (kind: string, subject: string, count: number, why: string) =>
    findings.push({
      kind,
      subject,
      count,
      recommendation: why,
      runs: (seenBefore.get(`${kind}|${subject}`) ?? 0) + 1,
    });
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
  const refused = events.filter((e) =>
    e.kind === "incident" || e.kind === "refusal"
  );
  for (
    const [code, count] of tally(
      [...failures, ...refused].map((e) => String(e.detail.code ?? "unknown")),
    )
  ) {
    add(
      "recurring_error",
      code,
      count,
      "Investigate this repeated failure before scheduling more work",
    );
  }
  const succeeded = new Map<string, number>();
  for (const e of events) {
    if (e.detail.ok !== true) continue;
    const s = String(
      e.detail.sourceId ?? reservations.get(String(e.detail.id)) ?? "",
    );
    succeeded.set(s, e.at);
  }
  const bySource = failures.flatMap((e) => {
    const s = String(
      e.detail.sourceId ?? reservations.get(String(e.detail.id)) ?? "unknown",
    );
    return (succeeded.get(s) ?? -1) > e.at ? [] : [s];
  });
  for (const [source, count] of tally(bySource)) {
    add(
      "failed_acquisition",
      source,
      count,
      "Review availability and the access path for this source",
    );
  }
  const lastFetch = new Map<string, number>();
  const repeats = new Map<string, number>();
  for (const e of events) {
    if (e.kind !== "reservation" || e.detail.attempt !== 1) continue;
    const prior = lastFetch.get(e.key);
    if (prior !== undefined && e.at - prior < 12 * 3_600_000) {
      repeats.set(e.key, (repeats.get(e.key) ?? 1) + 1);
    }
    lastFetch.set(e.key, e.at);
  }
  for (const [key, count] of repeats) {
    const source = events.find((e) => e.key === key && e.detail.sourceId)
      ?.detail.sourceId;
    add(
      "duplicated_research",
      `${String(source ?? "unknown")}:${key.slice(0, 12)}`,
      count,
      "Reuse cached evidence for this repeated source",
    );
  }
  const latest = new Map<string, EvidenceRecord>();
  for (const r of records) {
    const k = `${r.acquisitionMethod}|${r.canonicalUrl}`;
    const held = latest.get(k);
    if (!held || held.retrievedAt < r.retrievedAt) latest.set(k, r);
  }
  const current = [...latest.values()];
  const stale = current.filter((r) =>
    r.verificationStatus === "verified" && !isFresh(r, now)
  );
  if (stale.length) {
    add(
      "stale_assumption",
      "verified_records",
      stale.length,
      "Refresh and re-verify expired verified evidence",
    );
  }
  const conflicts =
    current.filter((r) =>
      isUsable(r, now) && r.assertions.some((a) => a.conflictsWith.length)
    ).length;
  if (conflicts) {
    add(
      "conflicting_evidence",
      "records",
      conflicts,
      "Resolve conflicting evidence with a reviewer",
    );
  }
  const body = {
    version: (previous?.version ?? 0) + 1,
    createdAt: new Date(now).toISOString(),
    prevHash: previous?.hash ?? GENESIS_HASH,
    findings,
  };
  return { ...body, hash: learningHash(body) };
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

const EXPORT_CHARS = Math.min(20_000, Math.floor(MAX_TEXT_CHARS / 3));

/**
 * Hand acquired evidence to the existing orchestration layer. Each input is
 * hash-checked, lists every assertion's own status and carries only a bounded
 * excerpt of the source text.
 */
export function toMissionInputs(
  items: readonly { record: EvidenceRecord; content: string }[],
  now: number,
): TextInput[] {
  const out: TextInput[] = [];
  for (const { record, content } of items) {
    if (out.length >= 10 || !isUsable(record, now)) continue;
    checkProvenance(record, content);
    const excerpt = sanitizeContent(readableContent(content), EXPORT_CHARS);
    const facts = record.assertions.filter((a) =>
      a.status !== "rejected" && a.kind !== "locator"
    ).slice(0, 60).map((a) =>
      `- [${a.status}/${a.kind}] ${a.subject} ${a.field}${
        a.metric ? ` (${a.metric})` : ""
      }: ${a.value}${a.unit ? ` ${a.unit}` : ""}${
        a.conflictsWith.length ? ` CONFLICTS: ${a.conflictsWith.join(",")}` : ""
      }`
    );
    if (
      detectPromptInjection(excerpt) || detectPromptInjection(facts.join("\n"))
    ) continue;
    out.push({
      id: record.id,
      modality: "text" as const,
      mediaType: "text/plain",
      text: isolateUntrusted(
        record.id,
        [
          `Source: ${record.finalUrl}`,
          `Organization: ${record.sourceOrganization}`,
          `Classification: ${record.evidenceClassification}`,
          `Published: ${record.publicationDate ?? "unknown"}`,
          `Retrieved: ${record.retrievedAt}; expires ${record.expiresAt}`,
          `Content sha256: ${record.contentHash}`,
          `Rules: ${STANDING_INVARIANTS.join(" ")}`,
          "Assertions:",
          ...facts,
          "Excerpt:",
          excerpt,
        ].join("\n"),
      ),
    });
  }
  return out;
}

export interface SwarmCycle {
  rejected: { requestId: string; reason: string }[];
  advisory: Advisory;
  outcomes: QueueOutcome[];
  claims: ClaimReview[];
  engineering: ReturnType<typeof engineer>;
  learning: LearningRecord;
  records: EvidenceRecord[];
}

/** Run one bounded cycle across the five swarms. */
export async function runSwarmCycle(params: {
  gateway: Gateway;
  store: AcquisitionStore;
  requests: readonly (AcquisitionRequest & { swarm?: Swarm })[];
  claims?: readonly Claim[];
  changes?: readonly { path: string; content: string | null }[];
  creditCap: number;
  /** Highest urgency any swarm may claim in this cycle. */
  highestPriority?: number;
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
      const cap = params.gateway.issue(
        `swarm-${swarm}`,
        swarm,
        ACQUIRING_ROLES.has(swarm) ? params.highestPriority : undefined,
      );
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
    for (const r of mission.rejected) {
      await params.store.append("refusal", "mission_rejected", now(), {
        code: "mission_rejected",
        agentId: "swarm-mission_alignment",
        requestId: r.requestId,
      });
    }
    const before = await handleFor("strategic_advisory").records();
    const cached = new Set<string>();
    let wantsProvider = false;
    for (const r of mission.accepted) {
      const p = acquisitionRequestSchema.safeParse(r);
      if (!p.success) continue;
      if (await params.gateway.isCached(r)) cached.add(r.id);
      else if (r.gap && channelOf(r) === "brightdata_fetch_api") {
        wantsProvider = true;
      }
    }
    let budget: BudgetDecision | null = null;
    let credits = 0;
    if (wantsProvider && params.creditCap > 0 && params.gateway.enabled) {
      try {
        budget = await params.gateway.budget();
        credits = Math.min(params.creditCap, budget.available);
      } catch (error) {
        const failure = toAcquisitionError(error);
        if (
          failure.code === "kill_switch" ||
          failure.code === "ledger_unavailable"
        ) {
          throw failure;
        }
      }
    }
    const advisory = advise(mission.accepted, {
      records: before,
      availableCredits: credits,
      budget,
      providerEnabled: params.gateway.enabled,
      cached,
      owners,
      highestPriority: params.highestPriority,
      learning: await params.store.latestLearning(),
      now: now(),
    });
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
    const outcomes = await drainQueue(
      queue,
      params.creditCap,
      params.gateway.isCached,
    );

    const records = await createReviewService(params.store, now).refresh();
    const claims = reviewClaims(params.claims ?? [], records, now());
    const engineering = engineer(params.changes ?? []);
    const events = await params.store.events(now() - 30 * 86_400_000);
    const history = await params.store.listEvidence(now() - 30 * 86_400_000);
    let learning = dream(
      await params.store.latestLearning(),
      events,
      history,
      now(),
    );
    try {
      await params.store.appendLearning(learning);
    } catch (error) {
      if (toAcquisitionError(error).code !== "write_conflict") throw error;
      learning = dream(
        await params.store.latestLearning(),
        events,
        history,
        now(),
      );
      await params.store.appendLearning(learning);
    }
    return {
      rejected: mission.rejected,
      advisory,
      outcomes,
      claims,
      engineering,
      learning,
      records,
    };
  } finally {
    for (const { release } of handles.values()) release();
  }
}
