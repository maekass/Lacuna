import Link from "next/link";
import { PatternSources, Tf } from "@/components/twenty-first/ui";

/** Unknown-address tools. No dataset figure is invented here. */
export default function MissingRecordTools() {
  return (
    <div className="mt-6 space-y-3">
      <Tf id="oversized-404" label="Oversized 404 Numeral">
        <p className="font-heading text-6xl text-foreground">404</p>
      </Tf>
      <Tf id="not-found" label="Not found">
        <p className="text-sm text-muted-foreground">
          No public Lacuna page is recorded at this address.
        </p>
        <ul className="mt-2 text-sm">
          <li>
            <Link className="text-primary underline" href="/">Hub</Link>
          </li>
          <li>
            <Link className="text-primary underline" href="/deals">Deals</Link>
          </li>
          <li>
            <Link className="text-primary underline" href="/methods">
              Methods
            </Link>
          </li>
        </ul>
      </Tf>
      <PatternSources surface="missing" />
    </div>
  );
}
