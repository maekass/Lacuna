import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dnsFailure = Object.assign(
  new Error("getaddrinfo ENOTFOUND db.example.org"),
  { code: "ENOTFOUND" },
);

vi.mock("@/lib/ingestion/secIngestPipeline", () => ({
  runSecIngest: () => Promise.reject(dnsFailure),
}));
vi.mock("@/lib/ingestion/pendingQueueMetrics", () => ({
  buildPendingQueueMetrics: () => Promise.reject(dnsFailure),
}));

describe("routes when Postgres is unreachable", () => {
  beforeEach(() => {
    vi.stubEnv("DATABASE_URL", "postgres://user@db.example.org/db");
    vi.stubEnv("CRON_SECRET", "test-cron");
    vi.stubEnv("SEC_EDGAR_USER_AGENT", "test agent");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns 503 from the SEC ingest cron", async () => {
    const { GET } = await import("@/app/api/cron/sec-ingest/route");
    const response = await GET(
      new Request("https://lacuna.test/api/cron/sec-ingest", {
        headers: { authorization: "Bearer test-cron" },
      }),
    );
    expect(response.status).toBe(503);
  });

  it("returns 503 from pending queue metrics", async () => {
    const { GET } = await import("@/app/api/deals/pending/metrics/route");
    expect((await GET()).status).toBe(503);
  });
});
