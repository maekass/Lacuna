/**
 * The single acquisition gateway. Every official-source and Bright Data
 * acquisition for the five swarms goes through here.
 */

import { randomUUID } from "node:crypto";
import { DELAY_MS, sleep } from "@/lib/ingestion/freeApi/rateLimit";
import { CTG_USER_AGENT } from "@/lib/ingestion/publicRecords/ctgovClient";
import {
  acquireSecRequestPermit,
  getSecUserAgent,
} from "@/lib/ingestion/secFairAccess";
import {
  type AccountCheck,
  CREDITS_PER_FETCH,
  type ProviderAdapter,
} from "./brightData";
import {
  assertReservation,
  type BudgetDecision,
  crossedThresholds,
  evaluateBudget,
  monthKey,
  RATE_LIMIT_PER_MINUTE,
  RUN_CREDIT_CAP,
} from "./budget";
import type { AcquisitionConfig } from "./config";
import {
  type AcquisitionMethod,
  type AcquisitionRequest,
  acquisitionRequestSchema,
  type AcquisitionResult,
  type AcquisitionSuccess,
  EVIDENCE_SCHEMA_VERSION,
  type EvidenceRecord,
  evidenceRecordSchema,
  type ParsedRequest,
  PRIORITIES,
  SWARMS,
} from "./contracts";
import { AcquisitionError, describeError, toAcquisitionError } from "./errors";
import { extractEvidence, EXTRACTION_VERSION } from "./extraction";
import {
  changedRecords,
  checkProvenance,
  isFresh,
  isUsable,
  reconcile,
} from "./governance";
import {
  assertPublicHost,
  fetchTransport,
  type Resolver,
  type Transport,
  withDeadline,
} from "./http";
import type { AcquisitionStore, CacheEntry } from "./ledger";
import { assertMission } from "./mission";
import {
  ACQUIRING_ROLES,
  type AgentRole,
  cacheKey,
  channelOf,
  chooseMethod,
  ROLE_PRIORITY,
  SECURITY_CODES,
} from "./routing";
import {
  detectAccessBarrier,
  detectPromptInjection,
  htmlText,
  MAX_CONTENT_CHARS,
  parseJsonSafely,
  readableContent,
  redactValue,
  robotsAllows,
  sanitizeContent,
  sha256,
} from "./security";
import {
  assertRedirect,
  organizationOf,
  type ResolvedSource,
  resolveSource,
} from "./sources";

export type { AgentRole };

/** Opaque credential issued by the operator to one agent. */
export interface Capability {
  readonly agentId: string;
  readonly role: AgentRole;
}

interface Grant {
  agentId: string;
  role: AgentRole;
  highest: number;
}

export interface GatewayOptions {
  config: AcquisitionConfig;
  store: AcquisitionStore;
  transport: Transport;
  provider: ProviderAdapter | null;
  resolver?: Resolver;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  maxAttempts?: number;
  /** Cap on credits this gateway instance may reserve, at most 25. */
  runCreditCap?: number;
  /** Isolate a benchmark run from shared cache and production evidence. */
  isolateEvidence?: boolean;
  /** Fetch anew instead of serving the cache, for smoke tests. */
  bypassCache?: boolean;
  consumerHealthAuthorized?: boolean;
  /** Wait for a free slot instead of failing on the local rate limit. */
  paceLiveRequests?: boolean;
  /** Offline evaluation only. Skips network pacing. */
  offline?: boolean;
  log?: (entry: Record<string, unknown>) => void;
}

export interface AgentGateway {
  acquire(request: AcquisitionRequest): Promise<AcquisitionResult>;
  acquirePages(
    request: AcquisitionRequest,
    pages: readonly string[],
  ): Promise<AcquisitionResult[]>;
  records(): Promise<EvidenceRecord[]>;
}

export interface Gateway {
  issue(agentId: string, role: AgentRole, highestPriority?: number): Capability;
  revoke(capability: Capability): void;
  forAgent(capability: Capability): AgentGateway;
  verifyAccount(): Promise<AccountCheck>;
  /** Whether a request would be served from the shared cache. */
  isCached(request: AcquisitionRequest): Promise<boolean>;
  readonly enabled: boolean;
  budget(): Promise<BudgetDecision>;
  engageKillSwitch(reason: string): Promise<void>;
  releaseKillSwitch(operator: string): Promise<void>;
}

const CIRCUIT_THRESHOLD = 4;
const CIRCUIT_COOLDOWN_MS = 15 * 60_000;
const MAX_REDIRECTS = 3;
const MAX_PAGES = 5;
/** Provider usage beyond this margin over local reservations stops spending. */
const UNEXPLAINED_USAGE = 100;
const DRIFT_REASON = "Provider usage grew beyond reserved credits";
export const EVIDENCE_HOURS = 72;

/** Create the gateway and keep its operator controls off agent handles. */
export function createGateway(options: GatewayOptions): Gateway {
  const { store, provider } = options;
  const config = Object.freeze({ ...options.config });
  const runCap = Math.min(
    options.runCreditCap ?? RUN_CREDIT_CAP,
    RUN_CREDIT_CAP,
  );
  if (!Number.isInteger(runCap) || runCap < 0) {
    throw new AcquisitionError("invalid_config", "Run credit cap is invalid");
  }
  const local = options.isolateEvidence ? new Set<string>() : null;
  const localCache = new Map<string, CacheEntry>();
  const transport = withDeadline(options.transport);
  if (options.offline && options.transport === fetchTransport) {
    throw new AcquisitionError(
      "invalid_config",
      "Offline acquisition cannot use the network transport",
    );
  }
  if (!options.offline && !store.durable) {
    throw new AcquisitionError(
      "ledger_unavailable",
      "Live acquisition requires a durable ledger",
    );
  }
  const now = options.now ?? Date.now;
  const wait = options.wait ?? sleep;
  const timeoutMs = options.timeoutMs ?? 75_000;
  const maxAttempts = Math.min(Math.max(options.maxAttempts ?? 2, 1), 3);
  const secrets = config.apiKey ? [config.apiKey.reveal()] : [];
  const grants = new WeakMap<Capability, Grant>();
  const inFlight = new Map<string, Promise<AcquisitionSuccess>>();
  const robots = new Map<string, string>();
  let runCredits = 0;
  let controller = new AbortController();
  let localKill = config.killSwitch;

  const log = (entry: Record<string, unknown>) =>
    options.log?.(redactValue(entry, secrets));
  const incident = async (code: string, agentId: string) => {
    await store.append("incident", code, now(), { code, agentId });
  };

  function grantOf(capability: Capability): Grant {
    const grant = capability && typeof capability === "object"
      ? grants.get(capability)
      : undefined;
    if (!grant) {
      throw new AcquisitionError(
        "unauthorized_agent",
        "Agent is not authorized",
      );
    }
    return grant;
  }

  async function assertRunning(): Promise<void> {
    if (localKill || (await store.control()).killed) {
      throw new AcquisitionError(
        "kill_switch",
        "Acquisition is stopped by the kill switch",
      );
    }
  }

  function requireProvider(): ProviderAdapter {
    if (!config.enabled) {
      throw new AcquisitionError(
        "disabled",
        "Bright Data acquisition is disabled",
      );
    }
    if (!config.apiKey || !provider) {
      throw new AcquisitionError(
        "missing_credentials",
        "Bright Data credentials are missing",
      );
    }
    return provider;
  }

  async function verifyAccount(): Promise<AccountCheck> {
    await assertRunning();
    const adapter = requireProvider();
    let checked: AccountCheck;
    try {
      const account = await adapter.verifyAccount(now);
      await store.append("entitlement", "account", now(), {
        ...account.entitlement,
      });
      checked = account;
    } catch (error) {
      const failure = toAcquisitionError(error);
      if (failure.code === "paid_exposure") {
        await engageKillSwitch(failure.message);
      }
      await incident(failure.code, "gateway");
      throw failure;
    }
    await checkDrift(checked);
    return checked;
  }

  async function engageKillSwitch(reason: string): Promise<void> {
    localKill = true;
    controller.abort();
    await store.setKilled(true, reason.slice(0, 200), now());
  }

  function ttlHours(source: ResolvedSource): number {
    return Math.min(config.cacheTtlHours, source.policy.ttlHours);
  }

  function officialHeaders(source: ResolvedSource): Record<string, string> {
    if (source.policy.id.startsWith("sec-")) {
      let ua = "offline";
      try {
        if (!options.offline) ua = getSecUserAgent();
      } catch {
        throw new AcquisitionError(
          "missing_credentials",
          "SEC_EDGAR_USER_AGENT is required for SEC requests",
        );
      }
      return { "User-Agent": ua, Accept: "*/*" };
    }
    if (options.offline) return { Accept: "*/*" };
    return {
      "User-Agent": CTG_USER_AGENT,
      Accept: "application/json, text/*;q=0.8",
    };
  }

  async function paceOfficial(source: ResolvedSource): Promise<void> {
    if (options.offline) return;
    if (source.policy.id.startsWith("sec-")) {
      return await acquireSecRequestPermit();
    }
    if (source.policy.id === "ncbi-api") return await wait(DELAY_MS.ncbi);
    if (source.policy.id === "openfda") return await wait(DELAY_MS.openFda);
    await wait(DELAY_MS.default);
  }

  interface Fetched {
    finalUrl: string;
    content: string;
    flags: string[];
  }

  function bound(text: string): Pick<Fetched, "content" | "flags"> {
    return text.length > MAX_CONTENT_CHARS
      ? {
        content: text.slice(0, MAX_CONTENT_CHARS),
        flags: ["content_truncated"],
      }
      : { content: text, flags: [] };
  }

  function officialContent(body: string): Pick<Fetched, "content" | "flags"> {
    const text = body.replace(/\u0000/g, "");
    const head = text.trimStart().charAt(0);
    if (head === "{" || head === "[") {
      parseJsonSafely(text);
      return { content: text, flags: [] };
    }
    return bound(
      head === "<" ? htmlText(text) : sanitizeContent(text, Infinity),
    );
  }

  function checkTarget(request: ParsedRequest, target: ResolvedSource): void {
    assertMission(
      { ...request, url: target.canonicalUrl },
      options.consumerHealthAuthorized === true,
    );
  }

  async function fetchOfficial(
    request: ParsedRequest,
    source: ResolvedSource,
  ): Promise<Fetched> {
    let current = source;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertRunning();
      await assertPublicHost(current.host, options.resolver);
      const headers = officialHeaders(current);
      let response;
      for (let attempt = 0;; attempt++) {
        await paceOfficial(current);
        try {
          response = await transport({
            url: current.canonicalUrl,
            headers,
            timeoutMs: Math.min(timeoutMs, 20_000),
            maxBytes: source.policy.id === "sec-archives"
              ? 8 * 1024 * 1024
              : undefined,
            signal: controller.signal,
          });
          if (response.status < 500 || attempt > 0) break;
        } catch (error) {
          const failure = toAcquisitionError(error);
          if (attempt > 0 || !failure.retryable) throw failure;
        }
        await wait(1_000);
        await assertRunning();
      }
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers["location"];
        if (!location) {
          throw new AcquisitionError(
            "redirect_rejected",
            "Redirect has no location",
          );
        }
        current = assertRedirect(current, location);
        checkTarget(request, current);
        continue;
      }
      if (response.status === 401 || response.status === 403) {
        throw new AcquisitionError(
          "access_restricted",
          "Official source refused access",
        );
      }
      if (response.status === 404 || response.status === 400) {
        throw new AcquisitionError(
          "target_rejected",
          `Official source returned ${response.status}`,
        );
      }
      if (response.status !== 200) {
        throw new AcquisitionError(
          "provider_failure",
          `Official source returned ${response.status}`,
        );
      }
      const fetched = officialContent(response.body);
      if (!fetched.content.trim()) {
        throw new AcquisitionError(
          "malformed_response",
          "Official source returned nothing",
        );
      }
      return { finalUrl: current.canonicalUrl, ...fetched };
    }
    throw new AcquisitionError("redirect_rejected", "Too many redirects");
  }

  async function assertRobots(source: ResolvedSource): Promise<void> {
    let text = robots.get(source.host);
    if (text === undefined) {
      await assertPublicHost(source.host, options.resolver);
      const { "User-Agent": agent } = officialHeaders(source);
      const response = await transport({
        url: `https://${source.host}/robots.txt`,
        headers: { "User-Agent": agent || CTG_USER_AGENT },
        timeoutMs: 15_000,
        maxBytes: 512 * 1024,
        signal: controller.signal,
      });
      if (response.status === 404 || response.status === 410) text = "";
      else if (
        response.status === 200 &&
        !/^\s*<(!doctype|html)/i.test(response.body)
      ) text = response.body;
      else {
        throw new AcquisitionError(
          "access_restricted",
          "Site crawling rules could not be confirmed",
        );
      }
      text ??= "";
      robots.set(source.host, text);
    }
    const url = new URL(source.canonicalUrl);
    if (!robotsAllows(text, url.pathname + url.search)) {
      throw new AcquisitionError(
        "access_restricted",
        "Site crawling rules disallow this path",
      );
    }
  }

  async function emitAlerts(decision: BudgetDecision): Promise<void> {
    const crossed = crossedThresholds(decision);
    if (!crossed.length) return;
    const month = monthKey(now());
    const start = Date.parse(`${month}-01T00:00:00Z`);
    const sent = new Set(
      (await store.events(start, "alert")).map((e) => e.key),
    );
    for (const threshold of crossed) {
      const key = `${month}:${threshold}`;
      if (sent.has(key)) continue;
      const detail = {
        threshold,
        consumed: decision.consumed,
        allowance: decision.allowance,
      };
      await store.append("alert", key, now(), detail);
      log({ event: "budget_alert", ...detail });
    }
  }

  /** Stop when provider usage grows far beyond what this ledger reserved. */
  async function checkDrift(account: AccountCheck): Promise<void> {
    const start = Date.parse(`${monthKey(now())}-01T00:00:00Z`);
    const acked = (await store.events(start, "drift_acknowledged")).at(-1);
    const floor = Number(acked?.detail.reading ?? 0);
    const [first] = (await store.events(start, "entitlement")).filter((e) =>
      e.seq >= floor
    );
    if (!first) return;
    const reserved = (await store.events(first.at, "reservation"))
      .filter((e) => e.seq > first.seq)
      .reduce((n, e) => n + e.credits, 0);
    const grown = account.entitlement.usedCredits -
      Number(first.detail.usedCredits);
    if (grown - reserved > UNEXPLAINED_USAGE) {
      await engageKillSwitch(DRIFT_REASON);
      throw new AcquisitionError("paid_exposure", DRIFT_REASON);
    }
  }

  function assertRunCap(): void {
    if (runCredits + CREDITS_PER_FETCH > runCap) {
      throw new AcquisitionError("run_cap", "This run's credit cap is reached");
    }
  }

  async function precheck(request: ParsedRequest): Promise<void> {
    await assertRunning();
    if ((await store.control()).circuitOpenUntil > now()) {
      throw new AcquisitionError(
        "circuit_open",
        "Provider circuit breaker is open",
      );
    }
    assertRunCap();
    const at = now();
    const usage = await store.usage(at, null);
    assertReservation(
      {
        dailyRemaining: config.dailyLimit - usage.day,
        monthlyRemaining: config.monthlyLimit - usage.month,
        providerRemaining: Infinity,
        available: Infinity,
        allowance: config.monthlyLimit,
        consumed: usage.month,
      },
      {
        credits: CREDITS_PER_FETCH,
        priority: PRIORITIES[request.priority],
        dailyLimit: config.dailyLimit,
        usage: { ...usage, lastMinute: 0 },
      },
    );
  }

  interface Tally {
    credits: number;
    attempts: number;
  }

  async function fetchProvider(
    request: ParsedRequest,
    source: ResolvedSource,
    grant: Grant,
    key: string,
    recordId: string,
    tally: Tally,
  ): Promise<Fetched> {
    const adapter = requireProvider();
    await precheck(request);
    await assertRobots(source);
    let lastError: AcquisitionError = new AcquisitionError(
      "provider_failure",
      "Provider failed",
    );
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await precheck(request);
      if (options.paceLiveRequests) {
        for (let i = 0; i < 15; i++) {
          const usage = await store.usage(now(), null);
          if (usage.lastMinute < RATE_LIMIT_PER_MINUTE) break;
          await wait(5_000);
          await assertRunning();
        }
      }
      const account = await verifyAccount();
      const id = randomUUID();
      const decision = await store.reserve(
        {
          id,
          at: now(),
          key,
          credits: CREDITS_PER_FETCH,
          detail: {
            agentId: grant.agentId,
            role: grant.role,
            sourceId: source.policy.id,
            requestId: request.id,
            recordId,
            attempt,
          },
        },
        account.entitlement,
        (state, usage, at) => {
          if (state.killed || localKill) {
            throw new AcquisitionError(
              "kill_switch",
              "Acquisition is stopped by the kill switch",
            );
          }
          if (state.circuitOpenUntil > at) {
            throw new AcquisitionError(
              "circuit_open",
              "Provider circuit breaker is open",
            );
          }
          const params = {
            dailyLimit: config.dailyLimit,
            monthlyLimit: config.monthlyLimit,
            entitlement: account.entitlement,
            usage,
            now: at,
          };
          assertReservation(evaluateBudget(params), {
            credits: CREDITS_PER_FETCH,
            priority: PRIORITIES[request.priority],
            dailyLimit: config.dailyLimit,
            usage,
          });
          assertRunCap();
          runCredits += CREDITS_PER_FETCH;
          return evaluateBudget({
            ...params,
            usage: {
              day: usage.day + CREDITS_PER_FETCH,
              month: usage.month + CREDITS_PER_FETCH,
              unreflected: usage.unreflected + CREDITS_PER_FETCH,
              lastMinute: usage.lastMinute + 1,
            },
          });
        },
        now,
      );
      tally.credits += CREDITS_PER_FETCH;
      tally.attempts += 1;
      try {
        await emitAlerts(decision);
        await assertRunning();
        const page = await adapter.fetchPage(source.canonicalUrl, {
          timeoutMs,
          signal: controller.signal,
        });
        const target = assertRedirect(source, page.finalUrl);
        if (target.canonicalUrl !== source.canonicalUrl) {
          checkTarget(request, target);
          await assertRobots(target);
        }
        const fetched = bound(sanitizeContent(page.markdown, Infinity));
        if (!fetched.content) {
          throw new AcquisitionError(
            "malformed_response",
            "Provider returned an empty page",
          );
        }
        if (detectAccessBarrier(fetched.content)) {
          throw new AcquisitionError(
            "access_restricted",
            "Page is behind an access barrier",
          );
        }
        await store.settle(id, now(), true, { recordId });
        await store.recordSuccess(now());
        return { finalUrl: target.canonicalUrl, ...fetched };
      } catch (error) {
        lastError = toAcquisitionError(error);
        if (lastError.code === "ledger_unavailable") throw lastError;
        if (
          lastError.code === "paid_exposure" ||
          lastError.code === "missing_credentials"
        ) {
          const code = lastError.code;
          try {
            await engageKillSwitch(lastError.message);
          } finally {
            await store.settle(id, now(), false, { code }).catch(() =>
              undefined
            );
          }
          throw lastError;
        }
        await store.settle(id, now(), false, { code: lastError.code });
        if (
          !SECURITY_CODES.has(lastError.code) &&
          !["kill_switch", "target_rejected", "mission_rejected"].includes(
            lastError.code,
          )
        ) {
          await store.recordFailure(
            now(),
            lastError.code === "rate_limited" ? 1 : CIRCUIT_THRESHOLD,
            CIRCUIT_COOLDOWN_MS,
          );
        }
        if (
          !lastError.retryable || lastError.code === "rate_limited" ||
          attempt === maxAttempts
        ) {
          throw lastError;
        }
        await wait(2_000 * 2 ** (attempt - 1));
      }
    }
    throw lastError;
  }

  function buildRecord(
    id: string,
    request: ParsedRequest,
    source: ResolvedSource,
    grant: Grant,
    method: AcquisitionMethod,
    fetched: Fetched,
  ): EvidenceRecord {
    const retrievedAt = now();
    const { content } = fetched;
    const extraction = extractEvidence(
      content,
      source.policy,
      fetched.finalUrl,
    );
    const injection = detectPromptInjection(readableContent(content)) ??
      detectPromptInjection(
        extraction.assertions.map((a) =>
          `${a.value}\n${a.quote}\n${a.context ?? ""}`
        )
          .join("\n"),
      );
    const integrity = extraction.flags.includes("literature_integrity_notice");
    const flags = [
      ...(injection ? ["prompt_injection"] : []),
      ...(extraction.method === "narrative-trial" &&
          !extraction.assertions.length
        ? ["no_structured_content"]
        : []),
      ...fetched.flags,
      ...extraction.flags,
      ...(local ? ["benchmark_sample"] : []),
    ];
    return evidenceRecordSchema.parse({
      schemaVersion: EVIDENCE_SCHEMA_VERSION,
      revision: 1,
      id,
      canonicalUrl: source.canonicalUrl,
      finalUrl: fetched.finalUrl,
      sourceId: source.policy.id,
      sourceOrganization: organizationOf(source),
      publicationDate: extraction.publicationDate,
      retrievedAt: new Date(retrievedAt).toISOString(),
      contentHash: sha256(content),
      acquisitionMethod: method,
      acquisitionGap: method === "brightdata_fetch_api" ? request.gap : null,
      extraction: { method: extraction.method, version: EXTRACTION_VERSION },
      agentId: grant.agentId,
      swarm: grant.role,
      priority: PRIORITIES[request.priority],
      objective: request.objective,
      materiality: request.materiality,
      verificationStatus: injection || integrity ? "quarantined" : "unverified",
      evidenceClassification: extraction.classification,
      assertions: injection ? [] : extraction.assertions,
      conflictingEvidence: [],
      expiresAt: new Date(retrievedAt + EVIDENCE_HOURS * 3_600_000)
        .toISOString(),
      freshnessHours: EVIDENCE_HOURS,
      flags,
      reviewedBy: null,
      reviewedAt: null,
    });
  }

  function keyOfRecord(record: EvidenceRecord): string {
    return cacheKey(record.acquisitionMethod, record.canonicalUrl);
  }

  async function liveRecords(): Promise<EvidenceRecord[]> {
    const rows = await store.listEvidence(now());
    return rows.filter((r) =>
      local ? local.has(r.id) : !r.flags.includes("benchmark_sample")
    );
  }

  /** Carry reviewer work forward when a refresh returns identical content. */
  function carryForward(
    record: EvidenceRecord,
    previous: EvidenceRecord | undefined,
  ): EvidenceRecord {
    if (
      local || !previous || previous.contentHash !== record.contentHash ||
      previous.extraction.version !== record.extraction.version ||
      !isUsable(record) || previous.verificationStatus === "quarantined"
    ) return record;
    return evidenceRecordSchema.parse({
      ...record,
      assertions: previous.assertions,
      verificationStatus: previous.verificationStatus,
      reviewedBy: previous.reviewedBy,
      reviewedAt: previous.reviewedAt,
      publicationDate: record.publicationDate ?? previous.publicationDate,
      flags: [
        ...new Set([
          ...record.flags,
          ...previous.flags.filter((f) =>
            f === "publication_date_from_reviewer"
          ),
          `carried_from:${previous.id}`,
        ]),
      ].slice(0, 20),
    });
  }

  async function storeRecord(
    record: EvidenceRecord,
    content: string,
    key: string,
  ): Promise<EvidenceRecord> {
    const unhide = (r: EvidenceRecord) =>
      local
        ? { ...r, flags: r.flags.filter((f) => f !== "benchmark_sample") }
        : r;
    const settle = (target: EvidenceRecord, others: EvidenceRecord[]) => {
      const all = [target, ...others];
      return reconcile(all.map(unhide), now()).map((r, i) =>
        local ? { ...r, flags: all[i].flags } : r
      );
    };
    const peers = async () =>
      (await liveRecords()).filter((r) => keyOfRecord(r) !== key);
    const previous = local ? null : await store.previousEvidence(key);
    const next = carryForward(record, previous ?? undefined);
    const saved = await store.saveEvidence(
      settle(next, await peers())[0],
      content,
      now(),
    );
    local?.add(saved.id);
    for (let i = 0; i < 3; i++) {
      const current = await store.latestEvidence(saved.id) ?? saved;
      const others = await peers();
      const checked = settle(current, others);
      const revised = changedRecords([current, ...others], checked);
      const held = previous && !local
        ? await store.latestEvidence(previous.id)
        : null;
      if (held && isUsable(held)) {
        revised.push({
          ...held,
          verificationStatus: "rejected",
          flags: [...held.flags.slice(0, 19), `superseded_by:${saved.id}`],
        });
      }
      if (!revised.length) return current;
      try {
        const written = await store.reviseEvidence(revised, now(), {
          action: "reconcile",
          by: saved.id,
        });
        return written.find((r) => r.id === saved.id) ?? current;
      } catch (error) {
        const failure = toAcquisitionError(error);
        if (failure.code !== "write_conflict") throw failure;
      }
    }
    await incident("write_conflict", "gateway");
    return saved;
  }

  async function fromCache(
    key: string,
    source: ResolvedSource,
    method: AcquisitionMethod,
  ): Promise<{ record: EvidenceRecord; content: string } | null> {
    if (!config.cacheEnabled || options.bypassCache) return null;
    const entry = local ? localCache.get(key) : await store.getCache(key);
    if (!entry) return null;
    const limit = Math.min(
      entry.expiresAt,
      entry.storedAt + ttlHours(source) * 3_600_000,
    );
    if (limit <= now()) return null;
    const stored = await store.latestEvidence(entry.recordId);
    const record = checkProvenance(stored, entry.content);
    if (
      record.canonicalUrl !== source.canonicalUrl ||
      record.acquisitionMethod !== method
    ) {
      throw new AcquisitionError(
        "provenance_incomplete",
        "Cached evidence belongs to another source",
      );
    }
    return isFresh(record, now()) ? { record, content: entry.content } : null;
  }

  async function runFresh(
    request: ParsedRequest,
    source: ResolvedSource,
    grant: Grant,
    method: AcquisitionMethod,
    key: string,
    tally: Tally,
  ): Promise<AcquisitionSuccess> {
    const owner = randomUUID();
    // Covers pacing, account checks, the fetch and snapshot polling.
    const leaseMs = (timeoutMs + 450_000) * maxAttempts + 60_000;
    let claimed = await store.claimLease(key, owner, now(), leaseMs);
    for (let i = 0; !claimed && i < 90; i++) {
      await wait(1_000);
      const hit = await fromCache(key, source, method);
      if (hit) {
        await store.append("deduplicated", key, now(), {
          method,
          agentId: grant.agentId,
        });
        return success(request, hit, "deduplicated", tally);
      }
      claimed = await store.claimLease(key, owner, now(), leaseMs);
    }
    if (!claimed) {
      throw new AcquisitionError(
        "duplicate_in_flight",
        "Another worker is acquiring this source",
      );
    }
    try {
      const hit = await fromCache(key, source, method);
      if (hit) {
        await store.append("cache_hit", key, now(), {
          method,
          agentId: grant.agentId,
        });
        return success(request, hit, "cache", tally);
      }
      const id = `ev_${randomUUID().replaceAll("-", "").slice(0, 24)}`;
      let fetched: Fetched;
      if (method === "official_api") {
        tally.attempts += 1;
        const detail = {
          method,
          agentId: grant.agentId,
          sourceId: source.policy.id,
          requestId: request.id,
        };
        try {
          fetched = await fetchOfficial(request, source);
          await store.append("attempt", key, now(), {
            ...detail,
            ok: true,
            recordId: id,
          });
        } catch (error) {
          const failure = toAcquisitionError(error);
          await store.append("attempt", key, now(), {
            ...detail,
            ok: false,
            code: failure.code,
          });
          throw failure;
        }
      } else {
        fetched = await fetchProvider(request, source, grant, key, id, tally);
      }
      await assertRunning();
      const { content } = fetched;
      const record = await storeRecord(
        buildRecord(id, request, source, grant, method, fetched),
        content,
        key,
      );
      if (record.flags.includes("prompt_injection")) {
        await incident("prompt_injection", grant.agentId);
      }
      if (config.cacheEnabled) {
        const storedAt = Date.parse(record.retrievedAt);
        const entry = {
          key,
          recordId: record.id,
          content,
          storedAt,
          expiresAt: storedAt + ttlHours(source) * 3_600_000,
        };
        if (local) localCache.set(key, entry);
        else await store.putCache(entry);
      }
      return success(request, { record, content }, "fresh", tally);
    } finally {
      await store.releaseLease(key, owner);
    }
  }

  function success(
    request: ParsedRequest,
    value: { record: EvidenceRecord; content: string },
    origin: AcquisitionSuccess["origin"],
    tally: Tally,
  ): AcquisitionSuccess {
    return {
      ok: true,
      requestId: request.id,
      origin,
      record: value.record,
      content: value.record.flags.includes("prompt_injection")
        ? ""
        : value.content,
      creditsSpent: tally.credits,
      attempts: tally.attempts,
      latencyMs: 0,
    };
  }

  async function acquire(
    capability: Capability,
    input: AcquisitionRequest,
  ): Promise<AcquisitionResult> {
    const started = now();
    const tally: Tally = { credits: 0, attempts: 0 };
    let requestId = "invalid";
    let agentId = "unknown";
    try {
      const grant = grantOf(capability);
      agentId = grant.agentId;
      if (!ACQUIRING_ROLES.has(grant.role)) {
        throw new AcquisitionError(
          "unauthorized_agent",
          "This role may not acquire evidence",
        );
      }
      const parsed = acquisitionRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new AcquisitionError(
          "invalid_request",
          "Acquisition request is invalid",
        );
      }
      const request = parsed.data;
      requestId = request.id;
      await assertRunning();
      assertMission(request, options.consumerHealthAuthorized === true);
      if (PRIORITIES[request.priority] < grant.highest) {
        throw new AcquisitionError(
          "unauthorized_agent",
          "Agent may not claim this priority",
        );
      }
      const source = resolveSource(request.url);
      const method = chooseMethod(request, source, grant.role);
      if (method === "brightdata_fetch_api") requireProvider();
      const key = cacheKey(method, source.canonicalUrl);

      const hit = await fromCache(key, source, method);
      if (hit) {
        await store.append("cache_hit", key, now(), { method, agentId });
        return {
          ...success(request, hit, "cache", tally),
          latencyMs: now() - started,
        };
      }
      const pending = inFlight.get(key);
      if (pending) {
        let shared: AcquisitionSuccess | null = null;
        try {
          shared = await pending;
        } catch (error) {
          const code = toAcquisitionError(error).code;
          if (code !== "daily_limit" && code !== "monthly_limit") throw error;
        }
        if (!shared) return await acquire(capability, input);
        await store.append("deduplicated", key, now(), { method, agentId });
        return {
          ...shared,
          requestId,
          origin: "deduplicated",
          creditsSpent: 0,
          attempts: 0,
          latencyMs: now() - started,
        };
      }
      const work = runFresh(request, source, grant, method, key, tally);
      inFlight.set(key, work);
      try {
        const result = await work;
        return { ...result, latencyMs: now() - started };
      } finally {
        inFlight.delete(key);
      }
    } catch (error) {
      const failure = toAcquisitionError(error);
      if (SECURITY_CODES.has(failure.code)) {
        await incident(failure.code, agentId).catch(() => undefined);
      } else if (
        tally.attempts === 0 && failure.code !== "ledger_unavailable"
      ) {
        await store.append("refusal", failure.code, now(), {
          code: failure.code,
          agentId,
          requestId,
        }).catch(() => undefined);
      }
      log({
        event: "acquisition_failed",
        requestId,
        agentId,
        code: failure.code,
      });
      return {
        ok: false,
        requestId,
        error: describeError(failure),
        creditsSpent: tally.credits,
        attempts: tally.attempts,
        latencyMs: now() - started,
      };
    }
  }

  return {
    enabled: config.enabled && config.apiKey !== null,
    async isCached(request) {
      const method = channelOf(request);
      if (!method) return false;
      const source = resolveSource(request.url);
      try {
        return await fromCache(
          cacheKey(method, source.canonicalUrl),
          source,
          method,
        ) !== null;
      } catch {
        return false;
      }
    },
    issue(agentId, role, highestPriority) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(agentId)) {
        throw new AcquisitionError("invalid_request", "Agent id is invalid");
      }
      if (
        role !== "operator" && !(SWARMS as readonly string[]).includes(role)
      ) {
        throw new AcquisitionError("unauthorized_agent", "Unknown role");
      }
      const capability: Capability = Object.freeze({ agentId, role });
      const highest = highestPriority ?? ROLE_PRIORITY[role];
      if (!Number.isInteger(highest) || highest < 1 || highest > 6) {
        throw new AcquisitionError("invalid_request", "Priority is invalid");
      }
      grants.set(capability, { agentId, role, highest });
      return capability;
    },
    revoke(capability) {
      grants.delete(capability);
    },
    forAgent(capability) {
      return Object.freeze({
        acquire: (request: AcquisitionRequest) => acquire(capability, request),
        acquirePages: async (
          request: AcquisitionRequest,
          pages: readonly string[],
        ): Promise<AcquisitionResult[]> => {
          const results: AcquisitionResult[] = [];
          try {
            grantOf(capability);
            if (
              !Array.isArray(pages) || pages.length >= MAX_PAGES ||
              !acquisitionRequestSchema.safeParse(request).success
            ) {
              throw new AcquisitionError(
                "invalid_request",
                "Paged acquisition request is invalid",
              );
            }
            const first = resolveSource(request.url);
            for (const page of pages) assertRedirect(first, page);
          } catch (error) {
            const failure = toAcquisitionError(error);
            if (SECURITY_CODES.has(failure.code)) {
              await incident(failure.code, "unknown").catch(() => undefined);
            }
            return [{
              ok: false,
              requestId: "invalid",
              error: describeError(failure),
              creditsSpent: 0,
              attempts: 0,
              latencyMs: 0,
            }];
          }
          for (const [i, url] of [request.url, ...pages].entries()) {
            const result = await acquire(capability, {
              ...request,
              id: `${request.id.slice(0, 74)}.p${i}`,
              url,
            });
            results.push(result);
            if (!result.ok) break;
          }
          return results;
        },
        records: () => {
          grantOf(capability);
          return liveRecords();
        },
      });
    },
    verifyAccount,
    async budget() {
      const account = await verifyAccount();
      const at = now();
      return evaluateBudget({
        dailyLimit: config.dailyLimit,
        monthlyLimit: config.monthlyLimit,
        entitlement: account.entitlement,
        usage: await store.usage(at, account.entitlement),
        now: at,
      });
    },
    engageKillSwitch,
    async releaseKillSwitch(operator) {
      if (config.killSwitch) {
        throw new AcquisitionError(
          "kill_switch",
          "BRIGHTDATA_KILL_SWITCH is set",
        );
      }
      if (!operator.trim()) {
        throw new AcquisitionError(
          "unauthorized_agent",
          "An operator is required",
        );
      }
      const control = await store.control();
      if (control.killed && control.killReason === DRIFT_REASON) {
        // Releasing a drift stop accepts the usage seen up to that stop.
        const start = Date.parse(`${monthKey(now())}-01T00:00:00Z`);
        const reading = (await store.events(start, "entitlement")).at(-1);
        if (reading) {
          await store.append("drift_acknowledged", "account", now(), {
            reading: reading.seq,
            operator: operator.slice(0, 80),
          });
        }
      }
      await store.setKilled(
        false,
        `released by ${operator.slice(0, 80)}`,
        now(),
      );
      controller = new AbortController();
      localKill = false;
    },
  };
}
