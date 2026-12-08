import { CitedSourceFooter } from "@/components/research/CitedSourceFooter";
import {
  CATALYTIC_CATALOG_LABEL,
  CATALYTIC_CITATIONS,
  CATALYTIC_NON_ADVICE,
  CATALYTIC_ROLE_LABELS,
  CATALYTIC_VEHICLES,
  type CatalyticFigure,
  type CatalyticVehicle,
  type RecyclesReturns,
} from "@/lib/research/catalyticVehicles";

const LABEL =
  "font-label text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-lacuna-plum";

const ROLE_ORDER = [
  "structure",
  "target-size",
  "committed-amount",
  "vehicle-amount",
  "round-size",
  "count",
  "outcome",
] as const;

function figuresInOrder(vehicle: CatalyticVehicle): CatalyticFigure[] {
  return ROLE_ORDER.flatMap((role) =>
    vehicle.figures.filter((figure) => figure.role === role)
  );
}

function citationLabel(id: string): string {
  return CATALYTIC_CITATIONS.find((citation) => citation.id === id)?.label ??
    id;
}

function recycleText(value: RecyclesReturns): string {
  if (value.status === "not-stated") return "not stated";
  return value.quote;
}

/**
 * Descriptive catalog of cited catalytic vehicles.
 * Rendered inside the Research HEART section. Strings only.
 */
export default function CatalyticVehiclesPanel() {
  return (
    <section
      className="grid gap-6 border-t border-lacuna-lavender/40 pt-8"
      aria-labelledby="catalytic-vehicles-heading"
      data-catalytic-catalog="vehicles"
    >
      <div className="rounded-2xl border border-lacuna-plum/30 bg-[#f7f6f8] px-4 py-3">
        <p className={LABEL}>{CATALYTIC_CATALOG_LABEL}</p>
        <h3
          id="catalytic-vehicles-heading"
          className="mt-2 font-heading text-2xl text-lacuna-plum"
        >
          Catalytic capital vehicles
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
          {CATALYTIC_NON_ADVICE}
        </p>
      </div>

      {CATALYTIC_VEHICLES.map((vehicle) => (
        <article
          key={vehicle.id}
          className="grid gap-4 rounded-2xl border border-lacuna-lavender/40 px-4 py-4"
          data-catalytic-vehicle={vehicle.id}
          data-reference-case={vehicle.referenceCase ? "yes" : "no"}
        >
          <header className="grid gap-2">
            {vehicle.referenceCase
              ? (
                <p className={LABEL}>
                  Structural reference from oncology
                </p>
              )
              : null}
            <h4 className="font-heading text-xl text-lacuna-plum">
              {vehicle.name}
            </h4>
            <p className="text-sm text-lacuna-blue">
              {vehicle.selfReported
                ? "Self-reported by the vehicle or its parent."
                : "Reported by a news article, not only by the vehicle."}
            </p>
          </header>

          <dl className="grid gap-3 sm:grid-cols-2">
            <Field label="Vehicle type" value={vehicle.vehicleType} />
            <Field label="Parent" value={vehicle.parentOrganization} />
            <Field label="Capital source" value={vehicle.capitalSource} />
            <Field
              label="Returns recycled"
              value={recycleText(vehicle.recyclesReturns)}
            />
            <Field
              label="Non-financial support"
              value={vehicle.nonFinancialSupport}
            />
            <Field label="Mission outcome" value={vehicle.missionOutcome} />
          </dl>

          <div className="grid gap-3">
            <p className={LABEL}>Figures</p>
            <ul className="grid gap-3">
              {figuresInOrder(vehicle).map((figure) => (
                <li
                  key={figure.id}
                  className="border-l-2 border-lacuna-lavender/70 pl-3"
                  data-figure-role={figure.role}
                >
                  <p className={LABEL}>{CATALYTIC_ROLE_LABELS[figure.role]}</p>
                  <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
                    {figure.statement}
                  </p>
                  <p className="mt-1 text-xs text-lacuna-text-secondary">
                    As of {figure.asOf}
                    {" · "}
                    {citationLabel(figure.citationId)}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className={LABEL}>Not on the page</p>
            <ul className="mt-2 grid gap-1 text-sm text-lacuna-blue">
              {vehicle.silences.map((item) => (
                <li key={item}>
                  {item}
                  {": not stated"}
                </li>
              ))}
            </ul>
          </div>
        </article>
      ))}

      <CitedSourceFooter
        sources={CATALYTIC_CITATIONS.map((citation) => ({
          label: citation.label,
          reference: citation.supports,
          url: citation.href,
        }))}
      />
    </section>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className={LABEL}>{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-lacuna-blue">{value}</dd>
    </div>
  );
}
