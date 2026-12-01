import { describe, expect, it } from "vitest";
import {
  assertDistinctOutputPaths,
  assertPaceFitsTimeout,
} from "@/lib/ai/evals/lift/liveOptions";

describe("lift eval live options", () => {
  it("rejects two outputs that resolve to the same file", () => {
    expect(() =>
      assertDistinctOutputPaths({
        "--record": "eval-artifacts/run.jsonl",
        "--manifest": "./eval-artifacts/../eval-artifacts/run.jsonl",
      })
    ).toThrow(/--record and --manifest point at the same file/);
  });

  it("accepts distinct outputs and ignores unset ones", () => {
    expect(() =>
      assertDistinctOutputPaths({
        "--record": "a/responses.jsonl",
        "--manifest": "a/manifest.json",
        "--write": undefined,
        "--markdown": "a/report.md",
      })
    ).not.toThrow();
  });

  it("accepts the pace used for the first live run", () => {
    expect(() => assertPaceFitsTimeout({ paceMs: 2000, concurrency: 1 })).not
      .toThrow();
    expect(() => assertPaceFitsTimeout({ paceMs: 0, concurrency: 4 })).not
      .toThrow();
  });

  it("rejects a pace that would time requests out in the queue", () => {
    expect(() => assertPaceFitsTimeout({ paceMs: 10_000, concurrency: 4 }))
      .toThrow(/Lower the concurrency or the pace/);
  });

  it("rejects malformed pace and concurrency", () => {
    expect(() => assertPaceFitsTimeout({ paceMs: Number.NaN, concurrency: 1 }))
      .toThrow(/--pace-ms/);
    expect(() => assertPaceFitsTimeout({ paceMs: 0, concurrency: 0 }))
      .toThrow(/--concurrency/);
  });
});
