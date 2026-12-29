/** Fail-closed configuration for Bright Data acquisition. */

import { inspect } from "node:util";
import { AcquisitionError } from "./errors";

/** Hard ceilings. Environment values may only lower them. */
export const HARD_DAILY_LIMIT = 130;
export const HARD_MONTHLY_LIMIT = 4000;
export const MAX_CACHE_TTL_HOURS = 24;

/** Holds a provider key without exposing it to logs or serialization. */
export class Secret {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  /** Return the key for the provider Authorization header only. */
  reveal(): string {
    return this.#value;
  }

  toString(): string {
    return "[redacted]";
  }

  toJSON(): string {
    return "[redacted]";
  }

  [inspect.custom](): string {
    return "[redacted]";
  }
}

export interface AcquisitionConfig {
  enabled: boolean;
  killSwitch: boolean;
  apiKey: Secret | null;
  dailyLimit: number;
  monthlyLimit: number;
  cacheEnabled: boolean;
  cacheTtlHours: number;
}

type Env = Readonly<Record<string, string | undefined>>;

function invalid(name: string, why: string): never {
  throw new AcquisitionError("invalid_config", `${name} ${why}`);
}

function flag(env: Env, name: string): boolean {
  const raw = env[name];
  if (raw === "true") return true;
  if (raw === "false") return false;
  return invalid(name, "must be exactly true or false");
}

function integer(env: Env, name: string, max: number): number {
  const raw = env[name];
  if (!raw || !/^\d{1,6}$/.test(raw)) {
    return invalid(name, "must be a whole number");
  }
  const value = Number(raw);
  if (value < 1 || value > max) {
    return invalid(name, `must be between 1 and ${max}`);
  }
  return value;
}

/**
 * Parse acquisition settings. An absent or false `BRIGHTDATA_ENABLED` leaves
 * acquisition off. When enabled, every spending control must be present and
 * must forbid paid usage.
 */
export function loadAcquisitionConfig(env: Env): AcquisitionConfig {
  const kill = env.BRIGHTDATA_KILL_SWITCH;
  const killSwitch = kill !== undefined && kill !== "" && kill !== "false";
  const enabledRaw = env.BRIGHTDATA_ENABLED;
  if (enabledRaw === undefined || enabledRaw === "" || enabledRaw === "false") {
    return {
      enabled: false,
      killSwitch,
      apiKey: null,
      dailyLimit: 0,
      monthlyLimit: 0,
      cacheEnabled: true,
      cacheTtlHours: MAX_CACHE_TTL_HOURS,
    };
  }
  if (enabledRaw !== "true") {
    invalid("BRIGHTDATA_ENABLED", "must be exactly true or false");
  }
  if (flag(env, "BRIGHTDATA_ALLOW_OVERAGE")) {
    invalid("BRIGHTDATA_ALLOW_OVERAGE", "must be false");
  }
  if (!flag(env, "BRIGHTDATA_FREE_TIER_ONLY")) {
    invalid("BRIGHTDATA_FREE_TIER_ONLY", "must be true");
  }
  if (env.BRIGHTDATA_MAX_PAID_SPEND_USD !== "0") {
    invalid("BRIGHTDATA_MAX_PAID_SPEND_USD", "must be 0");
  }
  const dailyLimit = integer(
    env,
    "BRIGHTDATA_DAILY_REQUEST_LIMIT",
    HARD_DAILY_LIMIT,
  );
  const monthlyLimit = integer(
    env,
    "BRIGHTDATA_MONTHLY_REQUEST_LIMIT",
    HARD_MONTHLY_LIMIT,
  );
  const cacheEnabled = flag(env, "BRIGHTDATA_CACHE_ENABLED");
  const cacheTtlHours = integer(
    env,
    "BRIGHTDATA_CACHE_TTL_HOURS",
    MAX_CACHE_TTL_HOURS,
  );
  const key = env.BRIGHTDATA_API_KEY?.trim() ?? "";
  if (key && /\s/.test(key)) {
    invalid("BRIGHTDATA_API_KEY", "contains whitespace");
  }
  return {
    enabled: true,
    killSwitch,
    apiKey: key ? new Secret(key) : null,
    dailyLimit,
    monthlyLimit,
    cacheEnabled,
    cacheTtlHours,
  };
}

/** Credential values to scrub from operator output, even when disabled. */
export function redactionSecrets(env: Env): string[] {
  const key = env.BRIGHTDATA_API_KEY?.trim() ?? "";
  return key ? [key] : [];
}
