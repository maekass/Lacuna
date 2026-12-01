/**
 * OpenRouter route for live lift eval runs, used only when the Vercel AI
 * Gateway account cannot serve requests (for example a billing block).
 *
 * It installs an OpenAI-compatible provider pointed at OpenRouter as the AI
 * SDK default provider, so `runEvidenceAsk` still resolves the same model id
 * string (`openai/gpt-4o-mini`) through the app's single code path. Only the
 * route to the model changes. Requests go through the curl-backed fetch so a
 * credential proxy can inject the bearer token.
 *
 * Contract:
 * - the upstream is pinned to OpenAI with no fallback (`provider.only` and
 *   `allow_fallbacks: false`), so another host cannot serve the model id;
 * - no `models` fallback list is sent;
 * - the model id each reply reports is collected so the run manifest can
 *   record what actually answered;
 * - the app's reply schema is sent in OpenAI strict form (optional fields
 *   become required-and-nullable) and nulls are removed from replies before
 *   the app validates them (see `toStrictSchema` and
 *   `dropEmptyOptionalFields`). Both are recorded in the run manifest. They
 *   mean a run on this route measures the model, prompt and retrieval, not
 *   whether the app's schema is accepted as shipped.
 *
 * Eval-only. Production inference never imports this module.
 */
import { createOpenAI } from "@ai-sdk/openai";
import {
  createCurlFetch,
  type CurlFetchOptions,
} from "@/lib/ai/evals/lift/curlTransport";

export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
export const OPENROUTER_UPSTREAM = "openai";

export interface OpenRouterTransportOptions extends CurlFetchOptions {
  /** Base URL override (tests point this at a local server). */
  baseURL?: string;
  /** Bearer value. A placeholder is fine behind a credential proxy. */
  apiKey: string;
  /** Inner fetch override (tests). Defaults to the curl-backed fetch. */
  fetchImpl?: typeof fetch;
  /**
   * Minimum gap between request starts, in milliseconds. A credential proxy
   * can rate-limit the tunnel (HTTP 429 on CONNECT) well below the provider's
   * own limit, so a paced run stays under it.
   */
  minIntervalMs?: number;
  /** Reissues for a proxy tunnel 429, which never reached the provider. */
  maxProxyReissues?: number;
  proxyReissueDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const PROXY_RATE_LIMIT = /CONNECT tunnel failed, response 429/;

export interface OpenRouterTransportHandle {
  restore: () => void;
  /** Model ids reported by OpenRouter replies, with counts. */
  servedModels: () => Record<string, number>;
  /** Sum of `usage.cost` reported by OpenRouter, in USD. */
  reportedCostUsd: () => number;
  /** HTTP 200 replies, and how many had empty optional placeholders removed. */
  replyCounts: () => { replies: number; normalized: number };
  /** Requests reissued after a proxy tunnel 429. */
  proxyReissues: () => number;
}

type GlobalWithProvider = typeof globalThis & {
  AI_SDK_DEFAULT_PROVIDER?: unknown;
};

type JsonSchema = Record<string, unknown>;

/**
 * Rewrite a JSON schema for OpenAI strict mode: every property of every
 * object becomes required, and a property that was optional also accepts
 * null. `default` is dropped because strict mode does not allow it.
 */
export function toStrictSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toStrictSchema);
  if (!schema || typeof schema !== "object") return schema;
  const node = { ...(schema as JsonSchema) };
  delete node.default;
  for (const key of ["items", "anyOf", "oneOf", "allOf"]) {
    if (key in node) node[key] = toStrictSchema(node[key]);
  }
  if (node.properties && typeof node.properties === "object") {
    const required = new Set(
      Array.isArray(node.required) ? node.required as string[] : [],
    );
    const properties: JsonSchema = {};
    for (
      const [name, child] of Object.entries(node.properties as JsonSchema)
    ) {
      const strict = toStrictSchema(child);
      properties[name] = required.has(name)
        ? strict
        : { anyOf: [strict, { type: "null" }] };
    }
    node.properties = properties;
    node.required = Object.keys(properties);
    node.additionalProperties = false;
  }
  return node;
}

/** Add the upstream pin to a chat-completions request body. */
export function pinUpstream(body: string): string {
  const parsed = JSON.parse(body) as Record<string, unknown>;
  delete parsed.models;
  parsed.provider = { only: [OPENROUTER_UPSTREAM], allow_fallbacks: false };
  parsed.usage = { include: true };
  // The app's draft schema has optional fields, which OpenAI's strict
  // structured-output mode rejects (HTTP 400). Send the same schema with each
  // optional field expressed as required-and-nullable, which strict mode
  // accepts. Nulls are removed from the reply before the app validates it
  // against its own unchanged Zod schema.
  const format = parsed.response_format as
    | { json_schema?: { schema?: unknown; strict?: boolean } }
    | undefined;
  if (format?.json_schema?.schema) {
    format.json_schema.schema = toStrictSchema(format.json_schema.schema);
    format.json_schema.strict = true;
  }
  return JSON.stringify(parsed);
}

const PLACEHOLDER_YEAR = 0;

function isPlaceholder(key: string, value: unknown): boolean {
  if (value === "" || value === null) return true;
  return key === "dataYear" && value === PLACEHOLDER_YEAR;
}

/**
 * In strict form the model returns null for an optional field it has nothing
 * for, and sometimes a placeholder (`""`, `dataYear: 0`). The app's Zod schema
 * rejects both. Drop them from optional fields only: the optional
 * keys of `claim.record` and the top-level `abstentionReason`. A record left
 * without its required `metric` or `value` is dropped whole (the record is
 * optional). Answer text, disposition, claim text and cited passage ids are
 * never touched, so nothing the scorer reads is changed. Returns the cleaned
 * content and whether anything was removed.
 */
export function dropEmptyOptionalFields(
  content: string,
): { content: string; changed: boolean } {
  let draft: Record<string, unknown>;
  try {
    draft = JSON.parse(content) as Record<string, unknown>;
  } catch {
    return { content, changed: false };
  }
  if (!draft || typeof draft !== "object" || Array.isArray(draft)) {
    return { content, changed: false };
  }
  let changed = false;
  if (isPlaceholder("abstentionReason", draft.abstentionReason)) {
    delete draft.abstentionReason;
    changed = true;
  }
  if (Array.isArray(draft.claims)) {
    for (const claim of draft.claims as Record<string, unknown>[]) {
      if (!claim || typeof claim !== "object") continue;
      if (claim.record === null) {
        delete claim.record;
        changed = true;
        continue;
      }
      const record = claim.record as Record<string, unknown> | undefined;
      if (!record || typeof record !== "object") continue;
      if (
        record.metric === "" || record.metric == null || record.value === ""
      ) {
        delete claim.record;
        changed = true;
        continue;
      }
      for (const key of Object.keys(record)) {
        if (key === "metric" || key === "value") continue;
        if (isPlaceholder(key, record[key])) {
          delete record[key];
          changed = true;
        }
      }
    }
  }
  return changed
    ? { content: JSON.stringify(draft), changed }
    : { content, changed };
}

export function installCurlOpenRouterTransport(
  options: OpenRouterTransportOptions,
): OpenRouterTransportHandle {
  const inner = options.fetchImpl ?? createCurlFetch(options);
  const served = new Map<string, number>();
  let cost = 0;
  let replies = 0;
  let normalized = 0;
  let reissues = 0;
  const sleep = options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const minInterval = Math.max(0, options.minIntervalMs ?? 0);
  const maxReissues = options.maxProxyReissues ?? 2;
  const reissueDelay = options.proxyReissueDelayMs ?? 5_000;
  let nextStart = 0;
  const pace = async () => {
    if (minInterval === 0) return;
    const now = Date.now();
    const start = Math.max(now, nextStart);
    nextStart = start + minInterval;
    if (start > now) await sleep(start - now);
  };
  const send = async (
    url: string,
    init: RequestInit,
  ): Promise<Response> => {
    for (let attempt = 0;; attempt++) {
      await pace();
      try {
        return await inner(url, init);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!PROXY_RATE_LIMIT.test(message) || attempt >= maxReissues) {
          throw error;
        }
        reissues += 1;
        await sleep(reissueDelay);
      }
    }
  };

  const pinnedFetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const body = request.method === "POST" ? await request.text() : undefined;
    const response = await send(request.url, {
      method: request.method,
      headers: request.headers,
      ...(body ? { body: pinUpstream(body) } : {}),
      signal: init?.signal,
    });
    if (!response.ok) return response;
    try {
      const reply = await response.clone().json() as {
        model?: unknown;
        usage?: { cost?: unknown };
        choices?: { message?: { content?: unknown } }[];
      };
      if (typeof reply.model === "string") {
        served.set(reply.model, (served.get(reply.model) ?? 0) + 1);
      }
      if (typeof reply.usage?.cost === "number") cost += reply.usage.cost;
      replies += 1;
      const message = reply.choices?.[0]?.message;
      if (message && typeof message.content === "string") {
        const cleaned = dropEmptyOptionalFields(message.content);
        if (cleaned.changed) {
          normalized += 1;
          message.content = cleaned.content;
          return new Response(JSON.stringify(reply), {
            status: response.status,
            statusText: response.statusText,
            headers: { "content-type": "application/json" },
          });
        }
      }
    } catch {
      // A non-JSON body is the SDK's to report.
    }
    return response;
  };

  const openrouter = createOpenAI({
    baseURL: options.baseURL ?? OPENROUTER_BASE_URL,
    apiKey: options.apiKey,
    fetch: pinnedFetch,
  });
  const provider = {
    specificationVersion: "v3" as const,
    // Chat completions, not the Responses API: OpenRouter's stable surface.
    languageModel: (modelId: string) => openrouter.chat(modelId),
    embeddingModel: (modelId: string) => {
      throw new Error(
        `OpenRouter eval transport has no embedding model ${modelId}`,
      );
    },
    imageModel: (modelId: string) => {
      throw new Error(
        `OpenRouter eval transport has no image model ${modelId}`,
      );
    },
  };

  const target = globalThis as GlobalWithProvider;
  const previous = target.AI_SDK_DEFAULT_PROVIDER;
  target.AI_SDK_DEFAULT_PROVIDER = provider;
  return {
    restore: () => {
      target.AI_SDK_DEFAULT_PROVIDER = previous;
    },
    servedModels: () => Object.fromEntries([...served.entries()].sort()),
    reportedCostUsd: () => cost,
    replyCounts: () => ({ replies, normalized }),
    proxyReissues: () => reissues,
  };
}
