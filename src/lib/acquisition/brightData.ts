/**
 * Bright Data adapter. It reads account protections and fetches one URL per
 * call through the Fetch API. It has no calls that change billing or zones.
 */

import { z } from "zod";
import { sleep } from "@/lib/ingestion/freeApi/rateLimit";
import type { EntitlementSnapshot } from "./budget";
import type { Secret } from "./config";
import { AcquisitionError } from "./errors";
import { type HttpResponse, type Transport, withDeadline } from "./http";
import { parseJsonSafely } from "./security";

export const BRIGHTDATA_API = "https://api.brightdata.com";
export const FETCH_API_DATASET = "gd_m6gjtfmeh43we6cqc";
export const FETCH_API_ENDPOINT = `${BRIGHTDATA_API}/datasets/v3/scrape`;
/** Fetch API costs one free credit per delivered record. */
export const CREDITS_PER_FETCH = 1;

export interface ProviderPage {
  finalUrl: string;
  title: string | null;
  markdown: string;
  structured: unknown;
}

export interface AccountCheck {
  entitlement: EntitlementSnapshot;
  protections: {
    autoRecharge: false;
    pendingCostsUsd: 0;
    prepaymentUsd: 0;
    planPrecommitUsd: 0;
    providerHardStop: "none_documented";
  };
}

export interface ProviderAdapter {
  verifyAccount(now: () => number): Promise<AccountCheck>;
  fetchPage(
    url: string,
    options: { timeoutMs: number; signal: AbortSignal },
  ): Promise<ProviderPage>;
}

const freeTierSchema = z.object({
  is_enabled: z.boolean(),
  included_credits: z.number().int().nonnegative(),
  used_credits: z.number().int().nonnegative(),
  left_credits: z.number().int().nonnegative(),
});
const money = z.number().finite();
const balanceSchema = z.object({
  balance: money,
  credit: money,
  prepayment: money,
  pending_costs: money,
});
const rechargeSchema = z.object({
  regular: z.object({ enabled: z.boolean() }),
  dataset: z.object({ enabled: z.boolean() }),
});
const plansSchema = z.object({
  plans: z.array(z.object({ is_current: z.boolean(), precommit: money })),
});
const recordSchema = z.object({
  url: z.string(),
  final_url: z.string(),
  markdown: z.string().min(1),
  page_title: z.string().nullish(),
  ld_json: z.unknown().optional(),
});

const SNAPSHOT_ID = /^[A-Za-z0-9_-]{4,64}$/;

/** Create the Bright Data adapter bound to one key. */
export function createBrightDataAdapter(
  key: Secret,
  rawTransport: Transport,
  wait: (ms: number) => Promise<void> = sleep,
): ProviderAdapter {
  const transport = withDeadline(rawTransport);
  const headers = () => ({
    Authorization: `Bearer ${key.reveal()}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  });

  async function account<S extends z.ZodType>(
    path: string,
    schema: S,
  ): Promise<z.output<S>> {
    let response: HttpResponse;
    try {
      response = await transport({
        url: `${BRIGHTDATA_API}${path}`,
        headers: headers(),
        timeoutMs: 20_000,
        maxBytes: 256 * 1024,
      });
    } catch {
      throw new AcquisitionError(
        "entitlement_unknown",
        `Account check ${path} failed`,
      );
    }
    if (response.status !== 200) {
      throw new AcquisitionError(
        "entitlement_unknown",
        `Account check ${path} returned ${response.status}`,
      );
    }
    let parsed;
    try {
      parsed = schema.safeParse(parseJsonSafely(response.body));
    } catch {
      throw new AcquisitionError(
        "entitlement_unknown",
        `Account check ${path} was unreadable`,
      );
    }
    if (!parsed.success) {
      throw new AcquisitionError(
        "entitlement_unknown",
        `Account check ${path} had an unexpected shape`,
      );
    }
    return parsed.data;
  }

  async function get(path: string, signal: AbortSignal): Promise<unknown> {
    const response = await transport({
      url: `${BRIGHTDATA_API}${path}`,
      headers: headers(),
      timeoutMs: 20_000,
      signal,
    });
    if (response.status !== 200) {
      throw new AcquisitionError(
        "provider_failure",
        `Snapshot request returned ${response.status}`,
      );
    }
    return parseJsonSafely(response.body);
  }

  async function awaitSnapshot(
    body: string,
    signal: AbortSignal,
  ): Promise<unknown> {
    const parsed = z.object({ snapshot_id: z.string().regex(SNAPSHOT_ID) })
      .safeParse(parseJsonSafely(body));
    if (!parsed.success) {
      throw new AcquisitionError(
        "malformed_response",
        "Snapshot id is invalid",
      );
    }
    const id = parsed.data.snapshot_id;
    for (let poll = 0; poll < 6; poll++) {
      await wait(10_000);
      if (signal.aborted) {
        throw new AcquisitionError("kill_switch", "Request was cancelled");
      }
      const progress = z.object({ status: z.string() }).safeParse(
        await get(`/datasets/v3/progress/${id}`, signal),
      );
      const status = progress.success ? progress.data.status : "";
      if (status === "ready") {
        return await get(`/datasets/v3/snapshot/${id}?format=json`, signal);
      }
      if (status !== "running" && status !== "starting") {
        throw new AcquisitionError(
          "provider_failure",
          "Snapshot did not complete",
        );
      }
    }
    throw new AcquisitionError("timeout", "Snapshot was not ready in time");
  }

  return {
    async verifyAccount(now) {
      const recharge = await account("/billing/autorecharge", rechargeSchema);
      if (recharge.regular.enabled || recharge.dataset.enabled) {
        throw new AcquisitionError(
          "paid_exposure",
          "Auto-recharge is enabled on the provider account",
        );
      }
      const balance = await account("/customer/balance", balanceSchema);
      if (
        balance.pending_costs !== 0 || balance.prepayment !== 0 ||
        balance.balance < 0
      ) {
        throw new AcquisitionError(
          "paid_exposure",
          "Provider account reports billed or committed cost",
        );
      }
      const plans = await account("/pricing_plans", plansSchema);
      const current = plans.plans.filter((plan) => plan.is_current);
      if (current.length !== 1) {
        throw new AcquisitionError(
          "entitlement_unknown",
          "Current provider plan is unknown",
        );
      }
      if (current[0].precommit !== 0) {
        throw new AcquisitionError(
          "paid_exposure",
          "Provider account is on a committed plan",
        );
      }
      const observedAt = now();
      const tier = await account("/trials/free_tier", freeTierSchema);
      if (!tier.is_enabled) {
        throw new AcquisitionError(
          "entitlement_unknown",
          "Free tier is not enabled on the provider account",
        );
      }
      return {
        entitlement: {
          observedAt,
          includedCredits: tier.included_credits,
          usedCredits: tier.used_credits,
          leftCredits: tier.left_credits,
        },
        protections: {
          autoRecharge: false,
          pendingCostsUsd: 0,
          prepaymentUsd: 0,
          planPrecommitUsd: 0,
          providerHardStop: "none_documented",
        },
      };
    },

    async fetchPage(url, { timeoutMs, signal }) {
      const query = new URLSearchParams({
        dataset_id: FETCH_API_DATASET,
        format: "json",
        include_errors: "true",
        notify: "false",
      });
      const response = await transport({
        url: `${FETCH_API_ENDPOINT}?${query}`,
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ input: [{ url }], limit_per_input: 1 }),
        timeoutMs,
        signal,
      });
      let payload: unknown;
      if (response.status === 200) {
        payload = parseJsonSafely(response.body);
      } else if (response.status === 202) {
        payload = await awaitSnapshot(response.body, signal);
      } else if (response.status === 401 || response.status === 403) {
        throw new AcquisitionError(
          "missing_credentials",
          "Provider refused the API key",
        );
      } else if (response.status === 402) {
        throw new AcquisitionError(
          "paid_exposure",
          "Provider requested payment",
        );
      } else if (response.status === 429) {
        throw new AcquisitionError(
          "rate_limited",
          "Provider rate limit reached",
          true,
        );
      } else if (response.status >= 500) {
        throw new AcquisitionError(
          "provider_failure",
          `Provider returned ${response.status}`,
          true,
        );
      } else {
        throw new AcquisitionError(
          "provider_failure",
          `Provider returned ${response.status}`,
        );
      }
      if (!Array.isArray(payload) || payload.length !== 1) {
        throw new AcquisitionError(
          "malformed_response",
          "Provider did not return exactly one record",
        );
      }
      const row = payload[0] as Record<string, unknown> | null;
      if (!row || typeof row !== "object") {
        throw new AcquisitionError(
          "malformed_response",
          "Provider record is malformed",
        );
      }
      if (typeof row.error_code === "string" || typeof row.error === "string") {
        const limited = typeof row.error_code === "string" &&
          row.error_code.endsWith("rate_limit");
        throw new AcquisitionError(
          limited ? "rate_limited" : "provider_failure",
          limited
            ? "Target site is rate limited"
            : "Provider could not retrieve the page",
        );
      }
      const record = recordSchema.safeParse(row);
      if (!record.success) {
        throw new AcquisitionError(
          "malformed_response",
          "Provider record is missing required fields",
        );
      }
      return {
        finalUrl: record.data.final_url,
        title: record.data.page_title ?? null,
        markdown: record.data.markdown,
        structured: record.data.ld_json ?? null,
      };
    },
  };
}
