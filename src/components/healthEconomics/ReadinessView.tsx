import type { CaseReadinessRecord } from "@/lib/healthEconomics/service";
import {
  READINESS_GATE_CONTRACT,
  readinessGateLabel,
  type ReadinessReport,
} from "@/lib/healthEconomics/readiness";

const ANALYSIS_LABEL: Record<ReadinessReport["analysisType"], string> = {
  burden: "Burden of disease",
  budget_impact: "Budget impact",
  cost_consequence: "Cost-consequence",
  cost_effectiveness: "Cost-effectiveness",
};

function SlotList({
  title,
  items,
}: {
  title: string;
  items: readonly { id: string; label: string; met?: boolean }[];
}) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-lacuna-plum">{title}</h4>
      {items.length === 0
        ? <p className="mt-1 text-sm text-lacuna-blue">None.</p>
        : (
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-lacuna-blue">
            {items.map((item) => (
              <li key={item.id}>
                {item.label}
                {item.met === undefined ? "" : item.met ? " — met" : " — unmet"}
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

function AnalysisPanel({ report }: { report: ReadinessReport }) {
  return (
    <section className="rounded-xl border border-lacuna-blue/20 p-4">
      <h3 className="text-lg font-semibold text-lacuna-text-primary">
        {ANALYSIS_LABEL[report.analysisType]}
        <span className="ml-2 text-sm font-semibold uppercase tracking-wide text-lacuna-blue">
          {readinessGateLabel(report.gate)}
        </span>
      </h3>
      {report.gate === "ready" && report.unresolvedDecisions.length > 0
        ? (
          <p className="mt-2 text-sm text-lacuna-blue">
            Unresolved methodological decisions remain. This result is not
            approval to publish a ratio.
          </p>
        )
        : null}
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <SlotList title="Required inputs" items={report.required} />
        <SlotList title="Missing inputs" items={report.missing} />
        <div>
          <h4 className="text-sm font-semibold text-lacuna-plum">
            Available inputs
          </h4>
          {report.available.length === 0
            ? <p className="mt-1 text-sm text-lacuna-blue">None pinned.</p>
            : (
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-lacuna-blue">
                {report.available.map((input) => (
                  <li key={`${input.parameterId}@${input.version}`}>
                    {input.quantity} ({input.status}
                    {input.admissible ? ", admissible" : ", not admissible"})
                  </li>
                ))}
              </ul>
            )}
        </div>
        <div>
          <h4 className="text-sm font-semibold text-lacuna-plum">
            Applicability concerns
          </h4>
          {report.applicabilityConcerns.length === 0
            ? <p className="mt-1 text-sm text-lacuna-blue">None.</p>
            : (
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-lacuna-blue">
                {report.applicabilityConcerns.map((concern) => (
                  <li key={`${concern.parameterId}-${concern.dimension}`}>
                    {concern.detail}
                  </li>
                ))}
              </ul>
            )}
          <h4 className="mt-3 text-sm font-semibold text-lacuna-plum">
            Unresolved methodological decisions
          </h4>
          {report.unresolvedDecisions.length === 0
            ? <p className="mt-1 text-sm text-lacuna-blue">None.</p>
            : (
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-lacuna-blue">
                {report.unresolvedDecisions.map((decision) => (
                  <li key={decision}>{decision}</li>
                ))}
              </ul>
            )}
        </div>
      </div>
    </section>
  );
}

/** Evidence-readiness board. One section per analysis type. No summary score. */
export default function ReadinessView({
  records,
}: {
  records: readonly CaseReadinessRecord[];
}) {
  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-lacuna-blue">
          Health economic research
        </p>
        <h1 className="lacuna-gradient-text text-3xl font-bold">
          Evidence readiness
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-lacuna-blue sm:text-base">
          Each case is judged separately for burden, budget impact,
          cost-consequence, and cost-effectiveness. A blocked result lists the
          missing input. {READINESS_GATE_CONTRACT}
        </p>
      </header>
      {records.map((record) => (
        <article
          key={`${record.researchCase.id}@${record.researchCase.version}`}
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">
            {record.researchCase.question}
          </h2>
          <p className="text-sm text-lacuna-blue">
            {[
              `Case ${record.researchCase.id} version ${record.researchCase.version}`,
              `Review status: ${record.researchCase.reviewStatus}`,
              `Template ${record.researchCase.modelTemplateId} version ${record.researchCase.modelTemplateVersion}`,
              `Evidence cutoff ${record.researchCase.evidenceCutoff}`,
            ].join(". ")}.
          </p>
          <p className="text-sm text-lacuna-blue">
            Run manifest {record.manifest.decision}. Executed: no. Input hash
            {" "}
            <code className="text-xs">
              {record.manifest.inputHash.slice(0, 12)}
            </code>.
          </p>
          <div className="space-y-4">
            {record.readiness.map((report) => (
              <AnalysisPanel
                key={report.analysisType}
                report={report}
              />
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
