/** Pure free-tier budget policy. */

import { HARD_DAILY_LIMIT, HARD_MONTHLY_LIMIT } from "./config";
import { AcquisitionError } from "./errors";

/** Credits never spent, covering provider rounding and billing delay. */
export const SAFETY_RESERVE_CREDITS = 250;
/** Largest documented monthly free allowance. */
export const MAX_FREE_CREDITS = 5000;
export const ENTITLEMENT_MAX_AGE_MS = 5 * 60_000;
export const RATE_LIMIT_PER_MINUTE = 10;
/** Provider usage can lag, so recently settled reservations still count. */
export const USAGE_LAG_MS = 15 * 60_000;
export const RUN_CREDIT_CAP = 25;
export const ALERT_THRESHOLDS = [50, 75, 90] as const;
export const PRIORITY_LEVELS = 6;

export interface EntitlementSnapshot {
  observedAt: number;
  includedCredits: number;
  usedCredits: number;
  leftCredits: number;
}

export interface UsageTotals {
  day: number;
  month: number;
  /** Reservations unresolved or settled near the snapshot. */
  unreflected: number;
  lastMinute: number;
}

export interface BudgetDecision {
  dailyRemaining: number;
  monthlyRemaining: number;
  providerRemaining: number;
  available: number;
  allowance: number;
  consumed: number;
}

/** UTC calendar day key. */
export function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** UTC calendar month key. */
export function monthKey(ms: number): string {
  return dayKey(ms).slice(0, 7);
}

/** Reject malformed or inconsistent entitlement readings. */
export function validateEntitlement(
  snapshot: EntitlementSnapshot,
  now: number,
): void {
  const values = [
    snapshot.includedCredits,
    snapshot.usedCredits,
    snapshot.leftCredits,
  ];
  if (values.some((value) => !Number.isInteger(value) || value < 0)) {
    throw new AcquisitionError(
      "entitlement_unknown",
      "Entitlement values are invalid",
    );
  }
  if (
    snapshot.includedCredits <= 0 || snapshot.includedCredits > MAX_FREE_CREDITS
  ) {
    throw new AcquisitionError(
      "entitlement_unknown",
      "Entitlement is outside the known free tier",
    );
  }
  if (
    snapshot.leftCredits > snapshot.includedCredits ||
    Math.abs(
        snapshot.usedCredits + snapshot.leftCredits - snapshot.includedCredits,
      ) > 1
  ) {
    throw new AcquisitionError(
      "entitlement_unknown",
      "Entitlement values are inconsistent",
    );
  }
  if (
    !Number.isFinite(snapshot.observedAt) ||
    snapshot.observedAt > now + 60_000 ||
    now - snapshot.observedAt > ENTITLEMENT_MAX_AGE_MS ||
    monthKey(snapshot.observedAt) !== monthKey(now)
  ) {
    throw new AcquisitionError(
      "entitlement_unknown",
      "Entitlement reading is stale",
    );
  }
}

/** Compute what remains under the lowest of the configured and provider limits. */
export function evaluateBudget(params: {
  dailyLimit: number;
  monthlyLimit: number;
  entitlement: EntitlementSnapshot;
  usage: UsageTotals;
  now: number;
}): BudgetDecision {
  const { entitlement, usage } = params;
  validateEntitlement(entitlement, params.now);
  const daily = Math.min(params.dailyLimit, HARD_DAILY_LIMIT);
  const monthly = Math.min(params.monthlyLimit, HARD_MONTHLY_LIMIT);
  const lag = Math.max(
    usage.unreflected,
    usage.month - entitlement.usedCredits,
    0,
  );
  const providerRemaining = Math.max(
    0,
    entitlement.leftCredits - lag - SAFETY_RESERVE_CREDITS,
  );
  const dailyRemaining = Math.max(0, daily - usage.day);
  const monthlyRemaining = Math.max(0, monthly - usage.month);
  const usableProvider = Math.max(
    0,
    entitlement.includedCredits - SAFETY_RESERVE_CREDITS,
  );
  const allowance = Math.min(monthly, usableProvider);
  const consumed = Math.max(usage.month, entitlement.usedCredits + lag);
  return {
    dailyRemaining,
    monthlyRemaining,
    providerRemaining,
    available: Math.min(dailyRemaining, monthlyRemaining, providerRemaining),
    allowance,
    consumed,
  };
}

/**
 * Share of the allowance a priority may consume. Lower priorities stop early
 * so material investigations keep headroom.
 */
export function priorityCeiling(priority: number): number {
  const shares = [1, 0.95, 0.85, 0.75, 0.6, 0.5];
  const share = shares[priority - 1];
  if (share === undefined) {
    throw new AcquisitionError("invalid_request", "Unknown priority");
  }
  return share;
}

/** Throw unless `credits` may be reserved now. */
export function assertReservation(
  decision: BudgetDecision,
  params: {
    credits: number;
    priority: number;
    dailyLimit: number;
    usage: UsageTotals;
  },
): void {
  const { credits, priority, usage } = params;
  if (!Number.isInteger(credits) || credits < 1 || credits > 5) {
    throw new AcquisitionError(
      "invalid_request",
      "Reservation size is invalid",
    );
  }
  if (decision.providerRemaining < credits) {
    throw new AcquisitionError(
      "entitlement_exhausted",
      "Free provider credits are exhausted",
    );
  }
  if (decision.monthlyRemaining < credits) {
    throw new AcquisitionError(
      "monthly_limit",
      "Monthly request limit reached",
    );
  }
  if (decision.dailyRemaining < credits) {
    throw new AcquisitionError("daily_limit", "Daily request limit reached");
  }
  const share = priorityCeiling(priority);
  const daily = Math.min(params.dailyLimit, HARD_DAILY_LIMIT);
  if (share < 1) {
    if (usage.day + credits > Math.ceil(daily * share)) {
      throw new AcquisitionError(
        "daily_limit",
        "Daily budget is reserved for higher priorities",
      );
    }
    if (decision.consumed + credits > Math.ceil(decision.allowance * share)) {
      throw new AcquisitionError(
        "monthly_limit",
        "Monthly budget is reserved for higher priorities",
      );
    }
  }
  if (usage.lastMinute + 1 > RATE_LIMIT_PER_MINUTE) {
    throw new AcquisitionError(
      "rate_limited",
      "Acquisition rate limit reached",
      true,
    );
  }
}

/** Alert thresholds crossed by current consumption. */
export function crossedThresholds(decision: BudgetDecision): number[] {
  if (decision.allowance <= 0) return [];
  const percent = (decision.consumed / decision.allowance) * 100;
  return ALERT_THRESHOLDS.filter((threshold) => percent >= threshold);
}
