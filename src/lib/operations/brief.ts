import {
  type OperationsModel,
  type OperationsStage,
  PILOT_MIN_DEALS,
} from "@/lib/operations/model";

/** Render a count or an even-n median without trailing zeros. */
export function formatOperationsNumber(value: number): string {
  if (!Number.isFinite(value)) return "";
  if (Number.isInteger(value)) return String(value);
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function stage(
  model: OperationsModel,
  id: OperationsStage["id"],
): OperationsStage {
  const found = model.stages.find((item) => item.id === id);
  if (!found) throw new Error(`missing stage ${id}`);
  return found;
}

/**
 * Stakeholder brief. Every figure comes from the operating model.
 * Dollar and day lines include the sample size they were computed on.
 */
export function stakeholderBrief(model: OperationsModel): readonly string[] {
  const { file } = model;
  const price = model.medianDisclosedUsdMillions === null
    ? "No disclosed price is on file, so the price median stays blank."
    : `The median disclosed price is ${
      formatOperationsNumber(model.medianDisclosedUsdMillions)
    } million USD (n=${file.disclosed}).`;
  const lag = model.medianCloseLagDays === null
    ? "No usable announcement-to-close pair is on file, so the cycle-time median stays blank."
    : `The median span from announcement to close is ${
      formatOperationsNumber(model.medianCloseLagDays)
    } days (n=${model.closeLagSample}).`;
  const queue = model.priorities[0] === undefined
    ? "Under the current rules, every row can answer consideration, close date, and sector-sheet questions."
    : `The first queue item is ${model.priorities[0].title}, which leaves ${
      model.priorities[0].blockedRows
    } rows unable to answer that question.`;
  const consideration = stage(model, "consideration");
  const close = stage(model, "close");
  const sectorSheet = stage(model, "sector-sheet");

  return [
    `As of ${model.asOf}, the verified file holds ${file.deals} acquisitions across ${model.sectorCount} sectors and ${model.acquirerCount} acquirers.`,
    `${file.disclosed} rows disclose a price. ${file.unofficial} rows store a number the note does not treat as disclosed consideration, and those amounts stay out of the median. ${file.withheld} rows record a withheld price and stay out of the median. ${price}`,
    `${file.closeRecorded} rows record a close date. ${file.closeMissing} rows leave closedDate blank, and those rows are omitted from cycle time. ${lag}`,
    `${model.pilotAcquirers} acquirers have at least ${PILOT_MIN_DEALS} verified deals and cover ${model.pilotDeals} rows. The same checks run on that cohort and on the full file. On the cohort, consideration is recorded for ${consideration.pilot} rows, a close date is recorded for ${close.pilot} rows, and ${sectorSheet.pilot} rows sit in a sector that clears the sheet rule.`,
    queue,
    "The spreadsheet repeats these figures with a section column, so a filter in Excel or Google Sheets rebuilds the brief. The SQL on this page is the text the parity check runs against the file.",
  ];
}
