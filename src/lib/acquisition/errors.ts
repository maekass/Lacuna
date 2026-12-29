/** Structured failures for the evidence acquisition gateway. */

export const ACQUISITION_ERROR_CODES = [
  "disabled",
  "kill_switch",
  "missing_credentials",
  "invalid_config",
  "entitlement_unknown",
  "entitlement_exhausted",
  "paid_exposure",
  "daily_limit",
  "monthly_limit",
  "unauthorized_agent",
  "invalid_request",
  "source_not_allowed",
  "unsafe_url",
  "redirect_rejected",
  "access_restricted",
  "mission_rejected",
  "gap_not_documented",
  "rate_limited",
  "circuit_open",
  "timeout",
  "provider_failure",
  "malformed_response",
  "response_too_large",
  "duplicate_in_flight",
  "ledger_unavailable",
  "provenance_incomplete",
  "promotion_denied",
  "write_conflict",
  "run_cap",
  "target_rejected",
] as const;

export type AcquisitionErrorCode = (typeof ACQUISITION_ERROR_CODES)[number];

export interface AcquisitionErrorShape {
  code: AcquisitionErrorCode;
  message: string;
  retryable: boolean;
}

/** Error carrying a stable code. Messages never include credentials. */
export class AcquisitionError extends Error {
  readonly code: AcquisitionErrorCode;
  readonly retryable: boolean;

  constructor(code: AcquisitionErrorCode, message: string, retryable = false) {
    super(message);
    this.name = "AcquisitionError";
    this.code = code;
    this.retryable = retryable;
  }
}

/** Normalize any thrown value into a structured failure. */
export function toAcquisitionError(error: unknown): AcquisitionError {
  if (error instanceof AcquisitionError) return error;
  return new AcquisitionError(
    "provider_failure",
    "Unexpected acquisition failure",
  );
}

/** Serializable view of a failure. */
export function describeError(error: AcquisitionError): AcquisitionErrorShape {
  return {
    code: error.code,
    message: error.message,
    retryable: error.retryable,
  };
}
