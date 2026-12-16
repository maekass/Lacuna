"use client";

import Metric from "@/components/Metric";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatOperationsNumber,
  stakeholderBrief,
} from "@/lib/operations/brief";
import type { OperationsModel } from "@/lib/operations/model";
import {
  OPERATIONS_MODELS,
  operationsMetric,
} from "@/lib/operations/provenance";
import { OperationsQueue } from "@/components/operations/OperationsQueue";
import { OperationsTables } from "@/components/operations/OperationsTables";
import type { ReactNode } from "react";

interface OperationsDeskProps {
  model: OperationsModel;
}

function Stat({ label, value, note }: {
  label: string;
  value: ReactNode;
  note: ReactNode;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs leading-relaxed text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}

/** Operating picture: coverage, pilot checks, queue, and the spreadsheet. */
export function OperationsDesk({ model }: OperationsDeskProps) {
  const brief = stakeholderBrief(model);
  const priceMissing = model.medianDisclosedUsdMillions === null;
  const lagMissing = model.medianCloseLagDays === null;

  return (
    <div className="max-w-4xl">
      <header className="mb-8">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Methods
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-foreground">
          Operating picture of the verified file
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Coverage SQL, a repeat-acquirer pilot, a spreadsheet model, and the
          queue those figures imply. Prices and cycle times use recorded values
          only. As of {model.asOf}.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="/api/export/operations.csv">Spreadsheet (.csv)</a>
          </Button>
          <Button asChild variant="outline">
            <a href="/api/export/operations.sql">Queries (.sql)</a>
          </Button>
        </div>
      </header>

      <section
        aria-label="File totals"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Stat
          label="Verified deals"
          value={
            <Metric
              label="Verified deals"
              provenance={operationsMetric(
                model.file.deals,
                OPERATIONS_MODELS.deals,
              )}
            />
          }
          note={
            <>
              <Metric
                label="Sectors with a verified deal"
                provenance={operationsMetric(
                  model.sectorCount,
                  OPERATIONS_MODELS.sectors,
                )}
              />
              {" sectors, "}
              <Metric
                label="Acquirers on verified deals"
                provenance={operationsMetric(
                  model.acquirerCount,
                  OPERATIONS_MODELS.acquirers,
                )}
              />
              {" acquirers"}
            </>
          }
        />
        <Stat
          label="Disclosed prices"
          value={
            <Metric
              label="Disclosed prices"
              provenance={operationsMetric(
                model.file.disclosed,
                OPERATIONS_MODELS.disclosed,
              )}
            />
          }
          note={
            <>
              <Metric
                label="Unofficial estimates"
                provenance={operationsMetric(
                  model.file.unofficial,
                  OPERATIONS_MODELS.unofficial,
                )}
              />
              {" unofficial estimates stay out. "}
              <Metric
                label="Withheld prices"
                provenance={operationsMetric(
                  model.file.withheld,
                  OPERATIONS_MODELS.withheld,
                )}
              />
              {" withheld in a note"}
            </>
          }
        />
        <Stat
          label="Median price"
          value={
            <Metric
              label="Median disclosed price"
              formatValue={formatOperationsNumber}
              provenance={operationsMetric(
                model.medianDisclosedUsdMillions,
                OPERATIONS_MODELS.medianPrice,
                { sampleSize: model.file.disclosed },
              )}
            />
          }
          note={priceMissing ? "No disclosed price" : (
            <>
              {"Million USD, n="}
              <Metric
                label="Disclosed-price sample"
                provenance={operationsMetric(
                  model.file.disclosed,
                  OPERATIONS_MODELS.disclosed,
                )}
              />
            </>
          )}
        />
        <Stat
          label="Median close lag"
          value={
            <Metric
              label="Median close lag"
              formatValue={formatOperationsNumber}
              provenance={operationsMetric(
                model.medianCloseLagDays,
                OPERATIONS_MODELS.medianLag,
                { sampleSize: model.closeLagSample },
              )}
            />
          }
          note={lagMissing ? "No usable pair" : (
            <>
              {"Days, n="}
              <Metric
                label="Close-lag sample"
                provenance={operationsMetric(
                  model.closeLagSample,
                  OPERATIONS_MODELS.closeLagSample,
                )}
              />
            </>
          )}
        />
      </section>

      <article className="mt-8" aria-labelledby="ops-brief-heading">
        <h2
          id="ops-brief-heading"
          className="text-lg font-semibold text-foreground"
        >
          Brief
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-foreground">
          {brief.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </article>

      <OperationsQueue model={model} />
      <OperationsTables model={model} />
    </div>
  );
}
