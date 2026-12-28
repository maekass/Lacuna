import { csvEscape } from "@/lib/api/csvEscape";
import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import { formatOperationsNumber } from "@/lib/operations/brief";
import {
  buildOperationsModel,
  considerationState,
  type OperationsModel,
  utcDaySpan,
} from "@/lib/operations/model";

export const OPERATIONS_CSV_HEADER = [
  "section",
  "entity",
  "metric",
  "value",
  "unit",
  "note",
] as const;

interface SheetRow {
  section: string;
  entity: string;
  metric: string;
  value: string;
  unit: string;
  note: string;
}

function row(
  section: string,
  entity: string,
  metric: string,
  value: string,
  unit: string,
  note = "",
): SheetRow {
  return { section, entity, metric, value, unit, note };
}

function countRow(
  section: string,
  entity: string,
  metric: string,
  value: number,
  note = "",
): SheetRow {
  return row(section, entity, metric, String(value), "count", note);
}

/**
 * Long-format workbook for Excel or Google Sheets.
 * Filter `section`. A blank value means the figure was withheld, not zero.
 */
export function operationsSheetRows(
  dataset: VerifiedDataset,
  model: OperationsModel = buildOperationsModel(dataset),
): SheetRow[] {
  const medianNote =
    "Even counts use the mean of the two central observations. Blank when the sample is empty or the sector sheet is withheld.";
  const rows: SheetRow[] = [
    row(
      "summary",
      "file",
      "as_of",
      model.asOf,
      "date",
      "provenance.lastUpdated",
    ),
    countRow("summary", "file", "deals", model.file.deals),
    countRow("summary", "file", "sectors", model.sectorCount),
    countRow("summary", "file", "acquirers", model.acquirerCount),
    countRow("summary", "file", "disclosed_prices", model.file.disclosed),
    countRow("summary", "file", "unofficial_amounts", model.file.unofficial),
    countRow("summary", "file", "withheld_prices", model.file.withheld),
    countRow(
      "summary",
      "file",
      "unrecorded_consideration",
      model.file.unrecorded,
    ),
    countRow("summary", "file", "close_dates", model.file.closeRecorded),
    countRow(
      "summary",
      "file",
      "close_dates_missing",
      model.file.closeMissing,
    ),
    row(
      "summary",
      "file",
      "median_disclosed",
      model.medianDisclosedUsdMillions === null
        ? ""
        : formatOperationsNumber(model.medianDisclosedUsdMillions),
      "usd_millions",
      `${medianNote} n=${model.file.disclosed}.`,
    ),
    row(
      "summary",
      "file",
      "median_close_lag",
      model.medianCloseLagDays === null
        ? ""
        : formatOperationsNumber(model.medianCloseLagDays),
      "days",
      `${medianNote} n=${model.closeLagSample}.`,
    ),
    countRow("summary", "pilot", "acquirers", model.pilotAcquirers),
    countRow("summary", "pilot", "deals", model.pilotDeals),
  ];

  for (const item of model.priorities) {
    rows.push(countRow(
      "priority",
      item.id,
      "blocked_rows",
      item.blockedRows,
      `${item.title}. ${item.question} ${item.nextStep}`,
    ));
  }
  for (const item of model.constraints) {
    rows.push(row("constraint", item.id, "rule", "", "text", item.text));
  }
  for (const stage of model.stages) {
    rows.push(countRow(
      "process",
      stage.id,
      "full_file_pass",
      stage.fullFile,
      stage.rule,
    ));
    rows.push(countRow(
      "process",
      stage.id,
      "pilot_pass",
      stage.pilot,
      stage.rule,
    ));
  }
  for (const sector of model.sectors) {
    rows.push(countRow("sector", sector.sector, "deals", sector.deals));
    rows.push(countRow(
      "sector",
      sector.sector,
      "disclosed_prices",
      sector.disclosed,
    ));
    rows.push(countRow(
      "sector",
      sector.sector,
      "close_dates",
      sector.closeRecorded,
    ));
    rows.push(row(
      "sector",
      sector.sector,
      "median_disclosed",
      sector.medianDisclosedUsdMillions === null
        ? ""
        : formatOperationsNumber(sector.medianDisclosedUsdMillions),
      "usd_millions",
      sector.sheet === "issued"
        ? `Sheet issued. n=${sector.disclosed}.`
        : "Insufficient disclosed data. Sheet withheld.",
    ));
  }
  for (const acquirer of model.acquirers) {
    const nameNote = acquirer.alsoRecordedAs.length === 0
      ? acquirer.acquirerId
      : `${acquirer.acquirerId}; also recorded as ${
        acquirer.alsoRecordedAs.join("; ")
      }`;
    rows.push(
      countRow(
        "acquirer",
        acquirer.acquirerName,
        "deals",
        acquirer.deals,
        nameNote,
      ),
    );
    rows.push(countRow(
      "acquirer",
      acquirer.acquirerName,
      "disclosed_prices",
      acquirer.disclosed,
      nameNote,
    ));
    rows.push(countRow(
      "acquirer",
      acquirer.acquirerName,
      "close_dates",
      acquirer.closeRecorded,
      nameNote,
    ));
    rows.push(row(
      "acquirer",
      acquirer.acquirerName,
      "pilot_cohort",
      acquirer.pilot ? "yes" : "no",
      "flag",
      nameNote,
    ));
  }

  const sectorByCompany = new Map(
    dataset.companies.map((company) => [company.id, company.sector]),
  );
  const pilotIds = new Set(
    model.acquirers.filter((acquirer) => acquirer.pilot).map((acquirer) =>
      acquirer.acquirerId
    ),
  );
  for (const deal of dataset.acquisitions) {
    const sector = sectorByCompany.get(deal.targetId) ?? "Unknown";
    const consideration = considerationState(deal);
    const lag = deal.closedDate
      ? utcDaySpan(deal.announcedDate, deal.closedDate)
      : null;
    rows.push(
      row("deal", deal.id, "target", deal.targetName, "text"),
      row(
        "deal",
        deal.id,
        "acquirer",
        deal.acquirerName,
        "text",
        deal.acquirerId,
      ),
      row("deal", deal.id, "sector", sector, "text"),
      row("deal", deal.id, "deal_type", deal.dealType, "text"),
      row("deal", deal.id, "announced", deal.announcedDate, "date"),
      row(
        "deal",
        deal.id,
        "closed",
        deal.closedDate ?? "",
        "date",
        deal.closedDate ? "" : "closedDate is blank",
      ),
      row(
        "deal",
        deal.id,
        "disclosed_value",
        consideration === "disclosed"
          ? formatOperationsNumber(deal.dealValue!)
          : "",
        "usd_millions",
        deal.dealValueNote ?? "",
      ),
      ...(consideration === "unofficial"
        ? [
          row(
            "deal",
            deal.id,
            "recorded_amount",
            formatOperationsNumber(deal.dealValue!),
            "usd_millions",
            deal.dealValueNote ?? "",
          ),
        ]
        : []),
      row("deal", deal.id, "consideration", consideration, "state"),
      row(
        "deal",
        deal.id,
        "close_lag",
        lag === null || lag < 0 ? "" : String(lag),
        "days",
        lag === null
          ? "no usable pair"
          : lag < 0
          ? "close precedes announcement"
          : "",
      ),
      row(
        "deal",
        deal.id,
        "pilot_cohort",
        pilotIds.has(deal.acquirerId) ? "yes" : "no",
        "flag",
      ),
    );
  }

  return rows;
}

/** CSV download. Values that could be formulas are neutralized. */
export function operationsSpreadsheet(dataset: VerifiedDataset): string {
  const lines = [
    OPERATIONS_CSV_HEADER.join(","),
    ...operationsSheetRows(dataset).map((item) =>
      [
        item.section,
        item.entity,
        item.metric,
        item.value,
        item.unit,
        item.note,
      ].map((value) => csvEscape(value)).join(",")
    ),
  ];
  return lines.join("\n");
}
