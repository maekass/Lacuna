import Link from "next/link";
import MissingRecordTools from "@/components/twenty-first/MissingRecordTools";

/** Shared copy for an unknown address. Both not-found routes use this. */
export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-semibold text-lacuna-plum">
        Page not found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-lacuna-blue">
        No public Lacuna page is recorded at this address.
      </p>
      <p className="mt-4 text-sm">
        <Link
          href="/"
          className="font-medium text-lacuna-plum underline underline-offset-2"
        >
          Back to the research workspace
        </Link>
      </p>
      <MissingRecordTools />
    </div>
  );
}
