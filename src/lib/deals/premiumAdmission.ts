import { recordedConsiderationIsDisclosed } from "./dealDossierCopy";
import { premiumMultiple, premiumPercent } from "./dealTiming";

/**
 * Whether a deal row's consideration and pre-deal amount may be shown as a
 * premium. This is not the company economic ledger: deal rows have no
 * `valueBasis`. The check uses the fields the row does have — the value note,
 * the pre-deal source, and the date precision — and fails closed.
 *
 * A failed premium does not unverify the transaction. Callers keep the
 * recorded amounts and withhold the ratio.
 */

const IMPLIED_DENOMINATOR = /\bimplied\b/i;

export const IMPLIED_PREMIUM_WITHHELD =
  "The pre-deal amount stays on the record. The premium is withheld because the source calls that amount implied, which is not an independently supported valuation compatible with the consideration.";

export const IMPLIED_PREMIUM_DILIGENCE =
  "Obtain a dated, independent pre-acquisition valuation whose basis matches the consideration before reading a premium.";

export const UNDISCLOSED_NUMERATOR_WITHHELD =
  "The consideration note says this amount is estimated or not disclosed. The premium is withheld. The recorded amount stays on the row.";

export const UNDISCLOSED_NUMERATOR_DILIGENCE =
  "Use the consideration the filing discloses before calculating a premium.";

export const MISSING_DENOMINATOR_SOURCE_WITHHELD =
  "The pre-deal amount has no source citation, so a premium is withheld. The recorded amounts stay on the row.";

export const MISSING_DENOMINATOR_SOURCE_DILIGENCE =
  "Cite the source and basis of the pre-deal amount before calculating a premium.";

export interface DealPremiumInput {
  readonly dealValue?: number;
  readonly dealValueNote?: string;
  readonly preDealValuation?: number;
  readonly preDealValuationSource?: string;
  readonly preDealValuationDatePrecision?: "day" | "month" | "quarter" | "year";
  readonly computedPremium?: number;
}

export type DealPremiumAdmission =
  | {
    readonly admissible: true;
    readonly multiple: number;
    readonly percent: number;
    /**
     * Coarse pre-deal dates still allow a current-catalog ratio.
     * They do not support a day-level replay of that denominator.
     */
    readonly dayLevelReplay: "admitted" | "withheld";
    readonly detail: "";
    readonly nextDiligence: "";
  }
  | {
    readonly admissible: false;
    readonly multiple: null;
    readonly percent: null;
    readonly dayLevelReplay: "withheld";
    readonly detail: string;
    readonly nextDiligence: string;
  };

function withheld(
  detail: string,
  nextDiligence: string,
): DealPremiumAdmission {
  return {
    admissible: false,
    multiple: null,
    percent: null,
    dayLevelReplay: "withheld",
    detail,
    nextDiligence,
  };
}

function hasPremiumInputs(input: DealPremiumInput): boolean {
  return typeof input.dealValue === "number" &&
    input.dealValue > 0 &&
    typeof input.preDealValuation === "number" &&
    input.preDealValuation > 0;
}

/**
 * Admit a premium only when the consideration is the row's disclosed amount
 * and the pre-deal source is not an implied mark. Curated `computedPremium`
 * does not bypass this check. Missing pairs stay quiet: there is no ratio
 * to withhold.
 */
export function admitDealPremium(
  input: DealPremiumInput,
): DealPremiumAdmission {
  const proposed = hasPremiumInputs(input) ||
    typeof input.computedPremium === "number";
  if (!proposed || !hasPremiumInputs(input)) {
    return withheld("", "");
  }

  if (
    !recordedConsiderationIsDisclosed(input.dealValue, input.dealValueNote)
  ) {
    return withheld(
      UNDISCLOSED_NUMERATOR_WITHHELD,
      UNDISCLOSED_NUMERATOR_DILIGENCE,
    );
  }

  const source = input.preDealValuationSource?.trim() ?? "";
  if (!source) {
    return withheld(
      MISSING_DENOMINATOR_SOURCE_WITHHELD,
      MISSING_DENOMINATOR_SOURCE_DILIGENCE,
    );
  }

  if (IMPLIED_DENOMINATOR.test(source)) {
    return withheld(IMPLIED_PREMIUM_WITHHELD, IMPLIED_PREMIUM_DILIGENCE);
  }

  const multiple = premiumMultiple({
    computedPremium: input.computedPremium,
    dealValue: input.dealValue,
    preDealValuation: input.preDealValuation,
  });
  if (multiple === null) return withheld("", "");

  return {
    admissible: true,
    multiple,
    percent: premiumPercent(multiple),
    dayLevelReplay: input.preDealValuationDatePrecision === "day"
      ? "admitted"
      : "withheld",
    detail: "",
    nextDiligence: "",
  };
}
