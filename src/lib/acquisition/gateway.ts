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
} from "./budget";
import type { AcquisitionConfig } from "./config";
import {
  type AcquisitionMethod,
  type AcquisitionRequest,
  acquisitionRequestSchema,
  type AcquisitionResult,
  type AcquisitionSuccess,
  type EvidenceRecord,
  evidenceRecordSchema,
  type ParsedRequest,
  PRIORITIES,
  type Swarm,
  SWARMS,
} from "./contracts";
import { AcquisitionError, describeError, toAcquisitionError } from "./errors";
import { extractEvidence, EXTRACTION_VERSION } from "./extraction";
import { checkProvenance, isFresh } from "./governance";
import {
  assertPublicHost,
  fetchTransport,
  type Resolver,
  type Transport,
  withDeadline,
} from "./http";
import type { AcquisitionStore } from "./ledger";
import { assertMission } from "./mission";
import {
  detectAccessBarrier,
  detectPromptInjection,
  MAX_CONTENT_CHARS,
  redactValue,
  robotsAllows,
  sanitizeContent,
  sha256,
} from "./security";
import { assertRedirect, type ResolvedSource, resolveSource } from "./sources";

export type AgentRole = Swarm | "operator";

/** Opaque credential issued by the operator to one agent. */
export interface Capability {
  readonly agentId: string;
  readonly role: AgentRole;
}

interface Grant {
  agentId: string;
  role: AgentRole;
}

const ACQUIRING_ROLES: ReadonlySet<AgentRole> = new Set([
  "scientific_review",
  "strategic_advisory",
  "operator",
]);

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
  /** Cap on credits this gateway instance may reserve. */
  runCreditCap?: number;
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
  issue(agentId: string, role: AgentRole): Capability;
  revoke(capability: Capability): void;
  forAgent(capability: Capability): AgentGateway;
  verifyAccount(): Promise<AccountCheck>;
  budget(): Promise<BudgetDecision>;
  engageKillSwitch(reason: string): Promise<void>;
  releaseKillSwitch(operator: string): Promise<void>;
}

const CIRCUIT_THRESHOLD = 4;
const CIRCUIT_COOLDOWN_MS = 15 * 60_000;
const MAX_REDIRECTS = 3;
const MAX_PAGES = 5;
const SECURITY_CODES = new Set([
  "unsafe_url",
  "redirect_rejected",
  "unauthorized_agent",
  "access_restricted",
  "provenance_incomplete",
]);

/** Create the gateway and keep its operator controls off agent handles. */
export function createGateway(options: GatewayOptions): Gateway {
  const { config, store, provider } = options;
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
    try {
      const account = await adapter.verifyAccount(now);
      await store.append("entitlement", "account", now(), {
        ...account.entitlement,
      });
      return account;
    } catch (error) {
      const failure = toAcquisitionError(error);
      if (failure.code === "paid_exposure") {
        await engageKillSwitch(failure.message);
      }
      await incident(failure.code, "gateway");
      throw failure;
    }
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
      const ua = options.offline ? "offline" : getSecUserAgent();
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

  async function fetchOfficial(
    source: ResolvedSource,
  ): Promise<{ url: string; content: string }> {
    let current = source;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHost(current.host, options.resolver);
      let headers: Record<string, string>;
      try {
        headers = officialHeaders(current);
      } catch {
        throw new AcquisitionError(
          "missing_credentials",
          "SEC_EDGAR_USER_AGENT is required for SEC requests",
        );
      }
      await paceOfficial(current);
      const response = await transport({
        url: current.canonicalUrl,
        headers,
        timeoutMs: Math.min(timeoutMs, 20_000),
        signal: controller.signal,
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers["location"];
        if (!location) {
          throw new AcquisitionError(
            "redirect_rejected",
            "Redirect has no location",
          );
        }
        current = assertRedirect(current, location);
        continue;
      }
      if (response.status === 401 || response.status === 403) {
        throw new AcquisitionError(
          "access_restricted",
          "Official source refused access",
        );
      }
      if (response.status !== 200) {
        throw new AcquisitionError(
          "provider_failure",
          `Official source returned ${response.status}`,
        );
      }
      if (!response.body.trim()) {
        throw new AcquisitionError(
          "malformed_response",
          "Official source returned nothing",
        );
      }
      const content = response.body.replace(/\u0000/g, "");
      if (content.length > 2 * 1024 * 1024) {
        throw new AcquisitionError(
          "response_too_large",
          "Official response exceeds the storage limit",
        );
      }
      return { url: source.canonicalUrl, content };
    }
    throw new AcquisitionError("redirect_rejected", "Too many redirects");
  }

  async function assertRobots(source: ResolvedSource): Promise<void> {
    let text = robots.get(source.host);
    if (text === undefined) {
      const response = await transport({
        url: `https://${source.host}/robots.txt`,
        headers: { "User-Agent": CTG_USER_AGENT },
        timeoutMs: 15_000,
        maxBytes: 512 * 1024,
        signal: controller.signal,
      });
      if (response.status === 404) text = "";
      else if (response.status === 200) text = response.body;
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
      (await store.events(start)).filter((e) => e.kind === "alert").map((e) =>
        e.key
      ),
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

  interface Tally {
    credits: number;
    attempts: number;
  }

  async function fetchProvider(
    request: ParsedRequest,
    source: ResolvedSource,
    grant: Grant,
    key: string,
    tally: Tally,
  ): Promise<string> {
    const adapter = requireProvider();
    await assertRobots(source);
    let lastError: AcquisitionError = new AcquisitionError(
      "provider_failure",
      "Provider failed",
    );
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await assertRunning();
      const control = await store.control();
      if (control.circuitOpenUntil > now()) {
        throw new AcquisitionError(
          "circuit_open",
          "Provider circuit breaker is open",
        );
      }
      if (
        options.runCreditCap !== undefined &&
        runCredits + CREDITS_PER_FETCH > options.runCreditCap
      ) {
        throw new AcquisitionError(
          "daily_limit",
          "This run's credit cap is reached",
        );
      }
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
      const at = now();
      const decision = await store.reserve(
        {
          id,
          at,
          key,
          credits: CREDITS_PER_FETCH,
          detail: {
            agentId: grant.agentId,
            role: grant.role,
            sourceId: source.policy.id,
            attempt,
          },
        },
        account.entitlement,
        (state, usage) => {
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
          if (
            options.runCreditCap !== undefined &&
            runCredits + CREDITS_PER_FETCH > options.runCreditCap
          ) {
            throw new AcquisitionError(
              "daily_limit",
              "This run's credit cap is reached",
            );
          }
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
      );
      tally.credits += CREDITS_PER_FETCH;
      tally.attempts += 1;
      await emitAlerts(decision);
      try {
        if (localKill) {
          throw new AcquisitionError(
            "kill_switch",
            "Acquisition is stopped by the kill switch",
          );
        }
        const page = await adapter.fetchPage(source.canonicalUrl, {
          timeoutMs,
          signal: controller.signal,
        });
        assertRedirect(source, page.finalUrl);
        const content = sanitizeContent(page.markdown);
        if (!content) {
          throw new AcquisitionError(
            "malformed_response",
            "Provider returned an empty page",
          );
        }
        if (detectAccessBarrier(content)) {
          throw new AcquisitionError(
            "access_restricted",
            "Page is behind an access barrier",
          );
        }
        await store.settle(id, now(), true, {});
        await store.recordSuccess();
        return content;
      } catch (error) {
        lastError = toAcquisitionError(error);
        if (lastError.code === "ledger_unavailable") throw lastError;
        await store.settle(id, now(), false, { code: lastError.code });
        if (
          lastError.code === "paid_exposure" ||
          lastError.code === "missing_credentials"
        ) {
          await engageKillSwitch(lastError.message);
          throw lastError;
        }
        if (
          !SECURITY_CODES.has(lastError.code) &&
          lastError.code !== "kill_switch"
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
    request: ParsedRequest,
    source: ResolvedSource,
    grant: Grant,
    method: AcquisitionMethod,
    content: string,
  ): EvidenceRecord {
    const retrievedAt = now();
    const contentHash = sha256(content);
    const injection = detectPromptInjection(
      content.slice(0, MAX_CONTENT_CHARS),
    );
    const extraction = extractEvidence(
      content,
      source.policy,
      source.canonicalUrl,
    );
    return evidenceRecordSchema.parse({
      id: `ev_${
        sha256(
          `${method}|${source.canonicalUrl}|${contentHash}|${retrievedAt}|${randomUUID()}`,
        ).slice(0, 24)
      }`,
      canonicalUrl: source.canonicalUrl,
      sourceId: source.policy.id,
      sourceOrganization: source.policy.organization,
      publicationDate: extraction.publicationDate ?? request.publicationDate ??
        null,
      retrievedAt: new Date(retrievedAt).toISOString(),
      contentHash,
      acquisitionMethod: method,
      extraction: { method: extraction.method, version: EXTRACTION_VERSION },
      agentId: grant.agentId,
      swarm: grant.role,
      priority: PRIORITIES[request.priority],
      objective: request.objective,
      materiality: request.materiality,
      verificationStatus: injection ? "quarantined" : "unverified",
      evidenceClassification: extraction.classification,
      assertions: injection ? [] : extraction.assertions,
      conflictingEvidence: [],
      expiresAt: new Date(retrievedAt + ttlHours(source) * 3_600_000)
        .toISOString(),
      freshnessHours: ttlHours(source),
      flags: injection ? ["prompt_injection"] : [],
      reviewedBy: null,
    });
  }

  async function fromCache(
    key: string,
  ): Promise<{ record: EvidenceRecord; content: string } | null> {
    if (!config.cacheEnabled) return null;
    const entry = await store.getCache(key);
    if (!entry || entry.expiresAt <= now()) return null;
    const stored = await store.latestEvidence(entry.recordId);
    const record = checkProvenance(stored, entry.content);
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
    const leaseMs = timeoutMs * maxAttempts + 180_000;
    if (!(await store.claimLease(key, owner, now(), leaseMs))) {
      for (let i = 0; i < 30; i++) {
        await wait(1_000);
        const hit = await fromCache(key);
        if (hit) return success(request, hit, "deduplicated", tally);
      }
      throw new AcquisitionError(
        "duplicate_in_flight",
        "Another worker is acquiring this source",
      );
    }
    try {
      const hit = await fromCache(key);
      if (hit) {
        await store.append("cache_hit", key, now(), {
          method,
          agentId: grant.agentId,
        });
        return success(request, hit, "cache", tally);
      }
      let content: string;
      if (method === "official_api") {
        tally.attempts += 1;
        try {
          content = (await fetchOfficial(source)).content;
          await store.append("attempt", key, now(), {
            method,
            ok: true,
            agentId: grant.agentId,
            sourceId: source.policy.id,
          });
        } catch (error) {
          const failure = toAcquisitionError(error);
          await store.append("attempt", key, now(), {
            method,
            ok: false,
            code: failure.code,
            agentId: grant.agentId,
            sourceId: source.policy.id,
          });
          throw failure;
        }
      } else {
        content = await fetchProvider(request, source, grant, key, tally);
      }
      await assertRunning();
      const record = buildRecord(request, source, grant, method, content);
      await store.saveEvidence(record, content);
      if (record.flags.includes("prompt_injection")) {
        await incident("prompt_injection", grant.agentId);
      }
      if (config.cacheEnabled) {
        await store.putCache({
          key,
          recordId: record.id,
          content,
          storedAt: Date.parse(record.retrievedAt),
          expiresAt: Date.parse(record.expiresAt),
        });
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
      content: value.content,
      creditsSpent: tally.credits,
      attempts: tally.attempts,
      latencyMs: 0,
    };
  }

  function chooseMethod(
    request: ParsedRequest,
    source: ResolvedSource,
    grant: Grant,
  ): AcquisitionMethod {
    if (request.gap?.reason === "smoke_test" && grant.role !== "operator") {
      throw new AcquisitionError(
        "unauthorized_agent",
        "Only the operator may run smoke tests",
      );
    }
    if (
      request.channel === "official" ||
      (request.channel === "auto" && source.policy.directApi)
    ) {
      if (!source.policy.directApi) {
        throw new AcquisitionError(
          "source_not_allowed",
          "Source has no direct official interface",
        );
      }
      return "official_api";
    }
    if (!request.gap) {
      throw new AcquisitionError(
        "gap_not_documented",
        "Bright Data acquisition needs a documented gap",
      );
    }
    if (
      source.policy.directApi &&
      request.gap.reason !== "independent_reconciliation"
    ) {
      throw new AcquisitionError(
        "gap_not_documented",
        "Use the official interface for this source",
      );
    }
    return "brightdata_fetch_api";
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
      const source = resolveSource(request.url);
      const method = chooseMethod(request, source, grant);
      if (method === "brightdata_fetch_api") requireProvider();
      const key = sha256(`${method}|${source.canonicalUrl}`);

      const hit = await fromCache(key);
      if (hit) {
        await store.append("cache_hit", key, now(), { method, agentId });
        return {
          ...success(request, hit, "cache", tally),
          latencyMs: now() - started,
        };
      }
      const pending = inFlight.get(key);
      if (pending) {
        const shared = await pending;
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
    issue(agentId, role) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(agentId)) {
        throw new AcquisitionError("invalid_request", "Agent id is invalid");
      }
      if (
        role !== "operator" && !(SWARMS as readonly string[]).includes(role)
      ) {
        throw new AcquisitionError("unauthorized_agent", "Unknown role");
      }
      const capability: Capability = Object.freeze({ agentId, role });
      grants.set(capability, { agentId, role });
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
            if (pages.length >= MAX_PAGES) {
              throw new AcquisitionError("invalid_request", "Too many pages");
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
          return store.listEvidence();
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
