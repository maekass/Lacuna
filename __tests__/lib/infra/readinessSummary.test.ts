import { describe, expect, it } from "vitest";
import {
  isDatabaseUnreachable,
  isPlaceholderDatabaseUrl,
} from "@/lib/infra/databaseAvailability";
import type { ReadinessPayload } from "@/lib/infra/healthCheck";
import { readinessFailure } from "@/lib/infra/readinessSummary";

function checks(databaseOk: boolean): ReadinessPayload["checks"] {
  return {
    dataset: {
      ok: true,
      source: "static",
      companies: 1,
      acquirers: 1,
      acquisitions: 1,
      validationErrors: 0,
      validationWarnings: 0,
    },
    database: { configured: true, ok: databaseOk, error: "secret-host" },
    variantStore: { enabled: false, ok: true },
  };
}

describe("readinessFailure", () => {
  it("is null for a ready response", () => {
    expect(readinessFailure(200, { ok: true, checks: checks(true) })).toBe(
      null,
    );
  });

  it("names a failing database check", () => {
    expect(readinessFailure(503, { ok: false, checks: checks(false) })).toBe(
      "Not ready: database check failed",
    );
    expect(readinessFailure(503, null)).toBe("Not ready: HTTP 503");
  });
});

describe("databaseAvailability", () => {
  it("recognizes unreachable databases", () => {
    expect(isDatabaseUnreachable(new Error("getaddrinfo ENOTFOUND x"))).toBe(
      true,
    );
    expect(
      isDatabaseUnreachable(
        Object.assign(new Error("connect"), { code: "ECONNREFUSED" }),
      ),
    ).toBe(true);
    expect(isDatabaseUnreachable(new Error("relation missing"))).toBe(false);
  });

  it("flags placeholder hosts", () => {
    expect(isPlaceholderDatabaseUrl("postgresql://u:p@ep-....neon.tech/db"))
      .toBe(true);
    expect(
      isPlaceholderDatabaseUrl(
        "postgresql://u:p@ep-calm-wind-123456.us-east-2.aws.neon.tech/db",
      ),
    ).toBe(false);
    expect(
      isPlaceholderDatabaseUrl("postgresql://lacuna:lacuna@localhost:5432/l"),
    ).toBe(false);
  });
});
