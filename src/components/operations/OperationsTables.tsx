import Metric from "@/components/Metric";
import { formatOperationsNumber } from "@/lib/operations/brief";
import {
  type OperationsModel,
  PILOT_MIN_DEALS,
  SECTOR_SHEET_MIN_DISCLOSED,
} from "@/lib/operations/model";
import {
  OPERATIONS_MODELS,
  operationsMetric,
} from "@/lib/operations/provenance";
import { operationsQueries } from "@/lib/operations/queries";

interface OperationsTablesProps {
  model: OperationsModel;
}

/** Sector sheets, acquirer load, and the SQL that reproduces the counts. */
export function OperationsTables({ model }: OperationsTablesProps) {
  const queries = operationsQueries();
  return (
    <div className="mt-10 space-y-10">
      <section aria-labelledby="ops-sectors-heading">
        <h2
          id="ops-sectors-heading"
          className="text-lg font-semibold text-foreground"
        >
          Sector sheets
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {"A median is filled when the sector has at least "}
          <Metric
            label="Sector sheet floor"
            provenance={operationsMetric(
              SECTOR_SHEET_MIN_DISCLOSED,
              OPERATIONS_MODELS.sectorFloor,
            )}
          />
          {" disclosed prices."}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <caption className="sr-only">
              Deals and disclosed medians by sector
            </caption>
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">Sector</th>
                <th scope="col" className="py-2 pr-3 font-medium">Deals</th>
                <th scope="col" className="py-2 pr-3 font-medium">Disclosed</th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  Close dates
                </th>
                <th scope="col" className="py-2 font-medium">
                  Median, USD millions
                </th>
              </tr>
            </thead>
            <tbody>
              {model.sectors.map((sector) => (
                <tr key={sector.sector} className="border-b border-border">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {sector.sector}
                  </th>
                  <td className="py-2 pr-3 tabular-nums">
                    <Metric
                      label={`${sector.sector} deals`}
                      provenance={operationsMetric(
                        sector.deals,
                        OPERATIONS_MODELS.sectorDeals,
                      )}
                    />
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    <Metric
                      label={`${sector.sector} disclosed prices`}
                      provenance={operationsMetric(
                        sector.disclosed,
                        OPERATIONS_MODELS.sectorDisclosed,
                      )}
                    />
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    <Metric
                      label={`${sector.sector} close dates`}
                      provenance={operationsMetric(
                        sector.closeRecorded,
                        OPERATIONS_MODELS.sectorClose,
                      )}
                    />
                  </td>
                  <td className="py-2">
                    <Metric
                      label={`${sector.sector} median disclosed price`}
                      formatValue={formatOperationsNumber}
                      provenance={operationsMetric(
                        sector.medianDisclosedUsdMillions,
                        OPERATIONS_MODELS.sectorMedian,
                        { sampleSize: sector.disclosed },
                      )}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="ops-acquirers-heading">
        <h2
          id="ops-acquirers-heading"
          className="text-lg font-semibold text-foreground"
        >
          Acquirer load
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {"Pilot rows are acquirers with at least "}
          <Metric
            label="Pilot deal floor"
            provenance={operationsMetric(
              PILOT_MIN_DEALS,
              OPERATIONS_MODELS.pilotFloor,
            )}
          />
          {" verified deals."}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-sm">
            <caption className="sr-only">Verified deals by acquirer</caption>
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">Acquirer</th>
                <th scope="col" className="py-2 pr-3 font-medium">Deals</th>
                <th scope="col" className="py-2 pr-3 font-medium">Disclosed</th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  Close dates
                </th>
                <th scope="col" className="py-2 font-medium">Pilot</th>
              </tr>
            </thead>
            <tbody>
              {model.acquirers.map((acquirer) => (
                <tr
                  key={acquirer.acquirerId}
                  className="border-b border-border"
                >
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {acquirer.acquirerName}
                    {acquirer.alsoRecordedAs.length > 0
                      ? (
                        <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                          Also recorded as {acquirer.alsoRecordedAs.join(", ")}
                        </span>
                      )
                      : null}
                  </th>
                  <td className="py-2 pr-3 tabular-nums">
                    <Metric
                      label={`${acquirer.acquirerName} deals`}
                      provenance={operationsMetric(
                        acquirer.deals,
                        OPERATIONS_MODELS.acquirerDeals,
                      )}
                    />
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    <Metric
                      label={`${acquirer.acquirerName} disclosed prices`}
                      provenance={operationsMetric(
                        acquirer.disclosed,
                        OPERATIONS_MODELS.acquirerDisclosed,
                      )}
                    />
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    <Metric
                      label={`${acquirer.acquirerName} close dates`}
                      provenance={operationsMetric(
                        acquirer.closeRecorded,
                        OPERATIONS_MODELS.acquirerClose,
                      )}
                    />
                  </td>
                  <td className="py-2">{acquirer.pilot ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="ops-sql-heading">
        <h2
          id="ops-sql-heading"
          className="text-lg font-semibold text-foreground"
        >
          SQL
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Same statements as the download and the parity check. They read the
          verified schema and leave missing prices and close dates null.
        </p>
        <div className="mt-3 space-y-2">
          {queries.map((query) => (
            <details
              key={query.id}
              className="rounded-xl border border-border bg-card px-3 py-2"
            >
              <summary className="cursor-pointer text-sm font-medium text-foreground">
                {query.purpose}
              </summary>
              <pre className="mt-2 overflow-x-auto text-xs leading-relaxed text-muted-foreground">
                <code>{query.sql}</code>
              </pre>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
