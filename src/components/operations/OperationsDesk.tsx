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
import { OperationsQueue } from "@/components/operations/OperationsQueue";
import { OperationsTables } from "@/components/operations/OperationsTables";

interface OperationsDeskProps {
  model: OperationsModel;
}

function Stat({ label, value, note }: {
  label: string;
  value: string;
  note: string;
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
  const price = model.medianDisclosedUsdMillions === null
    ? "Blank"
    : formatOperationsNumber(model.medianDisclosedUsdMillions);
  const lag = model.medianCloseLagDays === null
    ? "Blank"
    : formatOperationsNumber(model.medianCloseLagDays);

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
          value={String(model.file.deals)}
          note={`${model.sectorCount} sectors, ${model.acquirerCount} acquirers`}
        />
        <Stat
          label="Disclosed prices"
          value={String(model.file.disclosed)}
          note={`${model.file.withheld} withheld in a note`}
        />
        <Stat
          label="Median price"
          value={price}
          note={price === "Blank"
            ? "No disclosed price"
            : `Million USD, n=${model.file.disclosed}`}
        />
        <Stat
          label="Median close lag"
          value={lag}
          note={lag === "Blank"
            ? "No usable pair"
            : `Days, n=${model.closeLagSample}`}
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
