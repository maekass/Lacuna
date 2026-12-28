/** Execution backend for orchestration agents. */

import { APICallError } from "@ai-sdk/provider";
import {
  type LanguageModel,
  NoObjectGeneratedError,
  TypeValidationError,
} from "ai";
import type { z } from "zod";
import modelRoutes from "@/data/ai-models.routes.json";
import {
  generateInferenceObject,
  type InferenceMedia,
  isServerInferenceConfigured,
  resolveInferenceModel,
} from "@/lib/ai/inference";
import type { AgentProfile, ModelKey } from "./roster";

export type AgentRole = "orchestrator" | "advisor" | "dream" | "worker";

export type Operation =
  | "dream.recall"
  | "advise"
  | "plan"
  | "work"
  | "review"
  | "dream.integrity"
  | "synthesize"
  | "dream.consolidate";

export interface AgentCall<S extends z.ZodType> {
  role: AgentRole;
  agentId: string;
  operation: Operation;
  profile: AgentProfile;
  system: string;
  prompt: string;
  media: readonly InferenceMedia[];
  schema: S;
  signal?: AbortSignal;
}

export interface AgentRuntime {
  invoke<S extends z.ZodType>(call: AgentCall<S>): Promise<z.infer<S>>;
  /** Estimated spend so far in USD. */
  spentUsd(): number;
}

const MODELS: Record<ModelKey, { gateway: string; openai: string }> = {
  anthropic: { gateway: modelRoutes.insights, openai: "gpt-5.4-mini" },
  openai: { gateway: modelRoutes.classification, openai: "gpt-5.4-mini" },
  openaiFast: { gateway: "openai/gpt-5.4-mini", openai: "gpt-5.4-mini" },
  xai: { gateway: modelRoutes.spaceWhGap, openai: "gpt-4o-mini" },
  economy: { gateway: modelRoutes.evidenceAsk, openai: "gpt-4o-mini" },
};

/** Gateway slug behind a profile's model key. */
export function gatewayModelFor(key: ModelKey): string {
  return MODELS[key].gateway;
}

const MAX_OUTPUT: Record<Operation, number> = {
  "dream.recall": 800,
  advise: 2000,
  plan: 4000,
  work: 2000,
  review: 5000,
  "dream.integrity": 4000,
  synthesize: 4000,
  "dream.consolidate": 1200,
};

/** Runtime backed by Lacuna's AI Gateway inference path. */
export function createInferenceRuntime(options: {
  override?: LanguageModel;
  timeoutMs?: number;
} = {}): AgentRuntime {
  if (!options.override && !isServerInferenceConfigured()) {
    throw new Error(
      "No inference credential. Set AI_GATEWAY_API_KEY, VERCEL_OIDC_TOKEN, or OPENAI_API_KEY.",
    );
  }
  let spent = 0;
  return {
    async invoke(call) {
      const model = MODELS[call.profile.model];
      const resolved = resolveInferenceModel({
        gatewayModel: model.gateway,
        openaiModel: model.openai,
        override: options.override,
      });
      if (!resolved) throw new Error("Inference model unavailable");
      const result = await generateInferenceObject({
        resolved,
        system: call.system,
        prompt: call.prompt,
        media: call.media,
        schema: call.schema,
        schemaName: "orchestration",
        feature: "orchestration",
        gatewayTags: ["feature:orchestration", `role:${call.role}`],
        maxOutputTokens: MAX_OUTPUT[call.operation],
        timeoutMs: options.timeoutMs ?? 90_000,
        maxRetries: 1,
        abortSignal: call.signal,
      });
      spent += result.accounting.estimatedCostUsd;
      return result.data;
    },
    spentUsd: () => spent,
  };
}

const SYSTEMIC =
  /insufficient[_ ]quota|insufficient[_ ]credits|billing|credit balance|spend limit|payment required|api key|unauthori[sz]ed/i;
const TRANSIENT =
  /timeout|timed out|ECONNRESET|ECONNREFUSED|ETIMEDOUT|rate limit|overloaded|fetch failed/i;

/** Decide whether an invocation error is the agent's fault. */
export function classifyError(
  error: unknown,
  signal?: AbortSignal,
): { kind: "error" | "transient" | "systemic" | "aborted"; detail: string } {
  const detail = (error instanceof Error ? error.message : String(error)).slice(
    0,
    300,
  );
  if (signal?.aborted) {
    return { kind: "aborted", detail: "Cancelled by the caller" };
  }
  if (
    NoObjectGeneratedError.isInstance(error) ||
    TypeValidationError.isInstance(error)
  ) {
    return {
      kind: "error",
      detail: "Output did not match the required schema",
    };
  }
  const status = APICallError.isInstance(error)
    ? error.statusCode
    : error instanceof Error && "statusCode" in error &&
        typeof error.statusCode === "number"
    ? error.statusCode
    : undefined;
  if (
    status === 401 || status === 402 || status === 403 || SYSTEMIC.test(detail)
  ) {
    return { kind: "systemic", detail };
  }
  const name = error instanceof Error ? error.name : "";
  if (
    status === 429 || (status !== undefined && status >= 500) ||
    name === "AbortError" || name === "TimeoutError" || TRANSIENT.test(detail)
  ) {
    return { kind: "transient", detail };
  }
  return { kind: "error", detail };
}
