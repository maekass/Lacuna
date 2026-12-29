import { readFileSync } from "node:fs";
import path from "node:path";
import { newDb } from "pg-mem";
import { closePool, setPoolForTests } from "@/lib/data/dbClient";
import { createBrightDataAdapter } from "@/lib/acquisition/brightData";
import { loadAcquisitionConfig } from "@/lib/acquisition/config";
import type { AcquisitionRequest } from "@/lib/acquisition/contracts";
import { OFFLINE_ENV } from "@/lib/acquisition/evaluation";
import { createGateway, type GatewayOptions } from "@/lib/acquisition/gateway";
import type { HttpRequest, HttpResponse } from "@/lib/acquisition/http";
import { createMemoryStore } from "@/lib/acquisition/memoryStore";
import { createPostgresStore } from "@/lib/acquisition/postgresStore";

export const FAKE_KEY = "test-key-0123456789abcdef";
export const PAGE =
  "https://www.fda.gov/drugs/development-approval-process-drugs";
export const TRIAL = "https://clinicaltrials.gov/api/v2/studies/NCT01620528";
export const START = Date.UTC(2026, 11, 10, 12);

export const trialJson = readFileSync(
  path.resolve(
    __dirname,
    "../../src/data/therapeutics/fixtures/ctg/NCT01620528.json",
  ),
  "utf8",
);

export function env(overrides: Record<string, string | undefined> = {}) {
  return { ...OFFLINE_ENV, BRIGHTDATA_API_KEY: FAKE_KEY, ...overrides };
}

export function request(
  overrides: Partial<AcquisitionRequest> = {},
): AcquisitionRequest {
  return {
    id: "req-1",
    url: PAGE,
    priority: "integrity_or_security",
    objective: "clinical_evidence",
    materiality: "Regulatory page needed for the review",
    gap: {
      reason: "no_official_api",
      detail: "Guidance page has no official API",
    },
    ...overrides,
  };
}

export function pageRequest(
  i: number,
  overrides: Partial<AcquisitionRequest> = {},
) {
  return request({
    id: `req-${i}`,
    url: `https://www.fda.gov/drugs/page-${i}`,
    ...overrides,
  });
}

export interface FakeWorld {
  now: number;
  used: number;
  included: number;
  tierEnabled: boolean;
  recharge: boolean;
  pending: number;
  credit: number;
  balance: number;
  precommit: number;
  lag: number;
  snapshot: unknown[];
  accountStatus: number;
  content: (url: string) => string;
  finalUrl: (url: string) => string;
  providerResponses: HttpResponse[];
  official: (url: string) => HttpResponse;
  robots: HttpResponse;
  calls: HttpRequest[];
}

const json = (body: unknown, status = 200): HttpResponse => ({
  status,
  headers: {},
  body: JSON.stringify(body),
});

export function world(): FakeWorld {
  return {
    now: START,
    used: 0,
    included: 5000,
    tierEnabled: true,
    recharge: false,
    pending: 0,
    credit: 0,
    balance: 0,
    precommit: 0,
    lag: 0,
    snapshot: [],
    accountStatus: 200,
    content: () =>
      "The FDA approved this product for treatment of endometriosis-associated pain.",
    finalUrl: (url) => url,
    providerResponses: [],
    official: () => ({ status: 200, headers: {}, body: trialJson }),
    robots: {
      status: 200,
      headers: {},
      body: "User-agent: *\nDisallow: /blocked/\n",
    },
    calls: [],
  };
}

export function harness(
  w: FakeWorld = world(),
  options: Partial<GatewayOptions> & {
    vars?: Record<string, string | undefined>;
  } = {},
) {
  const { vars, ...rest } = options;
  const config = loadAcquisitionConfig(env(vars));
  const store = rest.store ?? createMemoryStore();
  const transport = (req: HttpRequest): Promise<HttpResponse> => {
    w.calls.push(req);
    const url = new URL(req.url);
    if (url.host === "api.brightdata.com") {
      if (req.headers?.Authorization !== `Bearer ${FAKE_KEY}`) {
        return Promise.resolve(json({}, 401));
      }
      if (url.pathname === "/datasets/v3/scrape") {
        const queued = w.providerResponses.shift();
        if (queued) return Promise.resolve(queued);
        const target =
          (JSON.parse(req.body ?? "{}") as { input: { url: string }[] })
            .input[0].url;
        w.used += 1;
        return Promise.resolve(
          json([{
            url: target,
            final_url: w.finalUrl(target),
            markdown: w.content(target),
            page_title: "Page",
          }]),
        );
      }
      if (url.pathname.startsWith("/datasets/v3/")) {
        const next = w.snapshot.shift();
        return Promise.resolve(next === undefined ? json({}, 500) : json(next));
      }
      if (w.accountStatus !== 200) {
        return Promise.resolve(json({}, w.accountStatus));
      }
      if (url.pathname === "/billing/autorecharge") {
        return Promise.resolve(
          json({
            regular: { enabled: w.recharge },
            dataset: { enabled: false },
          }),
        );
      }
      if (url.pathname === "/customer/balance") {
        return Promise.resolve(
          json({
            balance: w.balance,
            credit: w.credit,
            prepayment: 0,
            pending_costs: w.pending,
          }),
        );
      }
      if (url.pathname === "/pricing_plans") {
        return Promise.resolve(
          json({ plans: [{ is_current: true, precommit: w.precommit }] }),
        );
      }
      if (url.pathname === "/trials/free_tier") {
        return Promise.resolve(json({
          is_enabled: w.tierEnabled,
          included_credits: w.included,
          used_credits: w.used - w.lag,
          left_credits: w.included - w.used + w.lag,
        }));
      }
      return Promise.resolve(json({}, 404));
    }
    if (url.pathname === "/robots.txt") return Promise.resolve(w.robots);
    return Promise.resolve(w.official(req.url));
  };
  const logs: Record<string, unknown>[] = [];
  const wait = () => Promise.resolve();
  const live = (next: typeof config, extras: Partial<GatewayOptions> = {}) =>
    createGateway({
      config: next,
      store,
      transport,
      provider: next.apiKey
        ? createBrightDataAdapter(next.apiKey, transport, wait)
        : null,
      resolver: () => Promise.resolve(["8.8.8.8"]),
      now: () => w.now,
      wait,
      offline: true,
      log: (entry) => logs.push(entry),
      ...extras,
    });
  const provider = config.apiKey
    ? createBrightDataAdapter(config.apiKey, transport, wait)
    : null;
  const gateway = createGateway({
    config,
    transport,
    provider,
    resolver: () => Promise.resolve(["8.8.8.8"]),
    now: () => w.now,
    wait,
    offline: true,
    log: (entry) => logs.push(entry),
    ...rest,
    store,
  });
  const capability = gateway.issue("agent-1", "scientific_review", 1);
  const fetches = () =>
    w.calls.filter((c) => c.url.includes("/datasets/v3/scrape")).length;
  return {
    w,
    config,
    store,
    gateway,
    capability,
    agent: gateway.forAgent(capability),
    logs,
    fetches,
    live,
    transport,
  };
}

export function pgMemStore() {
  const db = newDb();
  const sql = readFileSync(
    path.resolve(__dirname, "../../db/migrations/014_acquisition_gateway.sql"),
    "utf8",
  );
  db.public.none(sql.split("-- append-only guard")[0]);
  const { Pool } = db.adapters.createPg();
  setPoolForTests(new Pool());
  return { store: createPostgresStore(), teardown: () => closePool() };
}

export { json };
