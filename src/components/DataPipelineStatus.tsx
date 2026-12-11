import DataQualityVisibility from "@/components/DataQualityVisibility";
import Card from "@/components/ui/SurfaceCard";
import type { DatasetPipelineStatus } from "@/lib/data/buildDatasetSummary";
import { listMeasurementArtifactStatuses } from "@/lib/data/measurementArtifactStatus";
import { buildPipelineHealthView } from "@/lib/data/pipelineHealth";

/**
 * Pipeline health from committed, hash-verified artifacts, plus the
 * measurement-layer census. Static mode has no live SEC ingest — that
 * absence is rendered, not filled in.
 */
export default function DataPipelineStatus({
  pipelines,
  flush = false,
}: {
  pipelines?: DatasetPipelineStatus;
  /** Parent panel owns the border. */
  flush?: boolean;
}) {
  const health = buildPipelineHealthView(new Date(), { pipelines });
  const measurementArtifacts = listMeasurementArtifactStatuses();

  return (
    <div className="space-y-4">
      <Card
        className={flush ? "h-full rounded-none border-0 shadow-none" : ""}
      >
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-lacuna-plum">
            Data Pipeline Status
          </h3>
          <p className="text-sm text-lacuna-blue">
            Counts and grades from verified artifacts — no fabricated latency or
            invented completion percentages.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4 sm:grid-cols-3">
          <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
            <div className="text-2xl font-bold text-blue-700">
              {health.dealsTotalLabel}
            </div>
            <div className="text-xs text-blue-600">Verified deals</div>
          </div>
          <div className="rounded-lg border border-border bg-muted p-3">
            <div className="text-2xl font-bold text-foreground">
              {health.companiesTotalLabel}
            </div>
            <div className="text-xs text-muted-foreground">Company records</div>
          </div>
          <div className="col-span-2 rounded-lg border border-amber-100 bg-amber-50 p-3 sm:col-span-1">
            <div className="text-sm font-semibold text-amber-900">
              {health.datasetAgeDaysLabel}
            </div>
            <div className="text-xs text-amber-800">
              Dataset as of {health.lastUpdated}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-lacuna-lavender/5 p-3">
            <div>
              <div className="font-medium text-lacuna-plum">
                SEC EDGAR ingest
              </div>
              <div className="text-xs text-lacuna-blue">
                {health.secIngestLabel}
              </div>
            </div>
            <span
              className={`rounded border px-2 py-1 text-xs font-medium ${
                health.secIngestConfigured
                  ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                  : "border-border bg-muted text-muted-foreground"
              }`}
            >
              {health.secIngestConfigured ? "Connected" : "Not connected"}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-lacuna-lavender/5 p-3">
            <div>
              <div className="font-medium text-lacuna-plum">
                Source-quality grades
              </div>
              <div className="text-xs text-lacuna-blue">
                Companies avg {health.companiesAvgScoreLabel} · deals avg{" "}
                {health.dealsAvgScoreLabel}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-lacuna-lavender/5 p-3">
            <div>
              <div className="font-medium text-lacuna-plum">
                Provenance instrumentation
              </div>
              <div className="text-xs text-lacuna-blue">
                {health.provenanceCoverageLabel}
              </div>
            </div>
          </div>
          {measurementArtifacts.map((artifact) => (
            <div
              key={artifact.id}
              className="flex items-center justify-between gap-3 rounded-lg bg-lacuna-lavender/5 p-3"
            >
              <div>
                <div className="font-medium text-lacuna-plum">
                  {artifact.label}
                </div>
                <div className="text-xs text-lacuna-blue">
                  {artifact.statusLabel}
                </div>
              </div>
              <span
                className={`shrink-0 rounded border px-2 py-1 text-xs font-medium ${
                  artifact.withheld
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-emerald-200 bg-emerald-100 text-emerald-800"
                }`}
              >
                {artifact.withheld ? "Withheld" : "Published"}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg border border-border bg-muted p-3">
          <p className="text-xs text-muted-foreground">
            Dataset version{" "}
            {health.datasetVersion}. Grades come from the committed curated
            file. When filing ingest is not connected, this panel does not show
            a live SEC feed and does not treat that as a healthy ingest.
          </p>
        </div>
      </Card>

      <DataQualityVisibility />
    </div>
  );
}
