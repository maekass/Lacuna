"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

function errorDigest(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string"
  ) {
    return error.digest;
  }
  return undefined;
}

export default function ProductError(
  { error, retry }: { error: unknown; retry: () => void },
) {
  const digest = errorDigest(error);

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="max-w-lg rounded-2xl border border-lacuna-lavender/40 bg-background p-6"
    >
      <h1 className="text-xl font-semibold text-lacuna-plum">
        This page did not load
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-lacuna-blue">
        The rest of Lacuna is still available. Retry this view, or return home.
      </p>
      {digest
        ? (
          <p className="mt-3 font-mono text-xs text-lacuna-blue/70">
            Error ref: {digest}
          </p>
        )
        : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="button" onClick={() => retry()}>
          Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">Back to home</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/deals">Verified deals</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/methods">Methods</Link>
        </Button>
      </div>
    </div>
  );
}
