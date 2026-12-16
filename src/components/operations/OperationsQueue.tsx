import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { type OperationsModel, PILOT_MIN_DEALS } from "@/lib/operations/model";

interface OperationsQueueProps {
  model: OperationsModel;
}

/** Competing work, standing rules, and the pilot checks. */
export function OperationsQueue({ model }: OperationsQueueProps) {
  return (
    <div className="mt-10 space-y-8">
      <section aria-labelledby="ops-queue-heading">
        <h2
          id="ops-queue-heading"
          className="text-lg font-semibold text-foreground"
        >
          Queue
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ordered by how many verified rows still cannot answer the question.
        </p>
        {model.priorities.length === 0
          ? (
            <p className="mt-3 text-sm text-foreground">
              The queue is clear under the current rules.
            </p>
          )
          : (
            <ol className="mt-3 space-y-3">
              {model.priorities.map((item, index) => (
                <li key={item.id}>
                  <Card size="sm">
                    <CardHeader>
                      <CardTitle>
                        {index + 1}. {item.title}
                      </CardTitle>
                      <CardDescription>
                        {item.blockedRows} rows
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm leading-relaxed">
                      <p>{item.question}</p>
                      <p className="text-muted-foreground">{item.nextStep}</p>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ol>
          )}
      </section>

      <section aria-labelledby="ops-rules-heading">
        <h2
          id="ops-rules-heading"
          className="text-lg font-semibold text-foreground"
        >
          Standing rules
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground">
          {model.constraints.map((item) => <li key={item.id}>{item.text}</li>)}
        </ul>
      </section>

      <section aria-labelledby="ops-pilot-heading">
        <h2
          id="ops-pilot-heading"
          className="text-lg font-semibold text-foreground"
        >
          Pilot
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {model.pilotAcquirers} acquirers with at least {PILOT_MIN_DEALS}{" "}
          verified deals cover {model.pilotDeals}{" "}
          rows. Pass counts are rows that clear the check. The denominator is
          {" "}
          {model.file.deals} on the full file and {model.pilotDeals}{" "}
          on the pilot.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <caption className="sr-only">
              Review checks on the full file and the pilot cohort
            </caption>
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">Check</th>
                <th scope="col" className="py-2 pr-3 font-medium">Rule</th>
                <th
                  scope="col"
                  className="whitespace-nowrap py-2 pr-3 font-medium"
                >
                  Full file
                </th>
                <th scope="col" className="whitespace-nowrap py-2 font-medium">
                  Pilot
                </th>
              </tr>
            </thead>
            <tbody>
              {model.stages.map((stage) => (
                <tr key={stage.id} className="border-b border-border">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {stage.label}
                  </th>
                  <td className="py-2 pr-3 text-muted-foreground">
                    {stage.rule}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums">
                    {stage.fullFile} / {model.file.deals}
                  </td>
                  <td className="whitespace-nowrap py-2 tabular-nums">
                    {stage.pilot} / {model.pilotDeals}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
