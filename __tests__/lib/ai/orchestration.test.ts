import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { APICallError } from "@ai-sdk/provider";
import { MockLanguageModelV3 } from "ai/test";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  type Advice,
  type AgentCall,
  type AgentRuntime,
  classifyError,
  consolidateDream,
  createDreamContext,
  createInferenceRuntime,
  createMemory,
  createRoster,
  DEFAULT_SPECIALTIES,
  loadMemory,
  loadMissionInput,
  type Mission,
  type MissionInput,
  type Operation,
  orchestrate,
  renderReport,
  saveMemory,
  STANDING_INVARIANTS,
  TEAM_SIZE,
  validateMissionInputs,
  type WorkerOutput,
} from "@/lib/ai/orchestration";
import { verifiedDealsInput } from "@/lib/ai/orchestration/datasetInput";

const PNG = new Uint8Array([
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  0,
  0,
]);
const PDF = new TextEncoder().encode("%PDF-1.4 sample");

const inputs: MissionInput[] = [
  {
    id: "deals",
    modality: "data",
    mediaType: "application/json",
    text: '[{"target":"Allegro"}]',
  },
  { id: "chart", modality: "image", mediaType: "image/png", data: PNG },
];

const mission: Mission = {
  id: "m1",
  objective: "Summarize what the supplied deal evidence shows",
  inputs,
};

const good: WorkerOutput = {
  summary: "The deal evidence names a single acquisition target.",
  findings: [{ claim: "Allegro is a target.", inputIds: ["deals"] }],
  gaps: ["Deal value is not disclosed."],
};

const noAdvice: Advice = {
  summary: "Proceed",
  risks: [],
  guidance: [],
  fire: [],
  hire: [],
  stop: false,
};

type Handler = (call: AgentCall<z.ZodType>, ids: string[]) => unknown;

function fakeRuntime(
  handlers: Partial<Record<Operation, Handler>> = {},
  costPerCall = 0,
) {
  const calls: AgentCall<z.ZodType>[] = [];
  const defaults: Record<Operation, Handler> = {
    "dream.recall": () => ({
      brief: "Stay with the supplied evidence",
      watchFor: ["invented values"],
    }),
    advise: () => noAdvice,
    plan: () => ({
      tasks: DEFAULT_SPECIALTIES.map((s) => ({
        specialty: s.id,
        instruction: s.focus,
        inputIds: ["deals", "chart"],
      })),
    }),
    work: () => good,
    review: (_c, ids) => ({
      reviews: ids.map((taskId) => ({
        taskId,
        score: 90,
        feedback: "Supported",
      })),
    }),
    "dream.integrity": (call, ids) => ({
      verdicts: (call.prompt.includes('"synthesis"') ? ["synthesis"] : ids).map(
        (taskId) => ({ taskId, aligned: true, detail: "On mission" }),
      ),
    }),
    synthesize: () => ({
      summary: "One target is evidenced.",
      findings: good.findings,
      openQuestions: [],
    }),
    "dream.consolidate": () => ({
      lessons: [{ topic: "Values", lesson: "Leave undisclosed values out." }],
    }),
  };
  const runtime: AgentRuntime = {
    invoke(call) {
      const typed = call as AgentCall<z.ZodType>;
      calls.push(typed);
      const ids = [...call.prompt.matchAll(/"taskId":"([^"]+)"/g)].map((m) =>
        m[1]
      );
      const handler = handlers[call.operation] ?? defaults[call.operation];
      return Promise.resolve().then(() =>
        call.schema.parse(handler(typed, ids))
      );
    },
    spentUsd: () => calls.length * costPerCall,
  };
  return { runtime, calls };
}

describe("orchestration roster and inputs", () => {
  it("creates 20 distinct seats", () => {
    const roster = createRoster();
    expect(roster.agents).toHaveLength(TEAM_SIZE);
    expect(new Set(roster.agents.map((a) => a.id)).size).toBe(TEAM_SIZE);
    expect(() => createRoster(DEFAULT_SPECIALTIES.slice(1))).toThrow(/20/);
  });

  it("loads multimodal files and rejects mismatches", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "orchestra-"));
    try {
      writeFileSync(path.join(dir, "a.png"), PNG);
      writeFileSync(path.join(dir, "b.pdf"), PDF);
      writeFileSync(path.join(dir, "c.csv"), "a,b\n1,2");
      writeFileSync(path.join(dir, "d.bin"), "nope");
      expect(loadMissionInput("a", path.join(dir, "a.png")).modality).toBe(
        "image",
      );
      expect(loadMissionInput("b", path.join(dir, "b.pdf")).modality).toBe(
        "document",
      );
      expect(loadMissionInput("c", path.join(dir, "c.csv")).modality).toBe(
        "data",
      );
      expect(() => loadMissionInput("d", path.join(dir, "d.bin"))).toThrow(
        /supported/,
      );
    } finally {
      rmSync(dir, { recursive: true });
    }
    expect(() => validateMissionInputs([inputs[0], inputs[0]])).toThrow(
      /Duplicate/,
    );
    expect(() =>
      validateMissionInputs([{
        id: "x",
        modality: "image",
        mediaType: "image/jpeg",
        data: PNG,
      }])
    ).toThrow(/match/);
    expect(() => validateMissionInputs([verifiedDealsInput()])).not.toThrow();
  });
});

describe("orchestrate", () => {
  it("supervises all 20 agents with counsel, integrity checks, and memory", async () => {
    const memory = createMemory();
    const { runtime, calls } = fakeRuntime();
    const report = await orchestrate(mission, { runtime, memory });
    expect(report.run.status).toBe("complete");
    const work = calls.filter((c) => c.operation === "work");
    expect(new Set(work.map((c) => c.agentId)).size).toBe(20);
    expect(
      work.every((c) =>
        c.media.length === 1 && c.prompt.includes("Dream brief")
      ),
    ).toBe(true);
    expect(calls[0].role).toBe("dream");
    expect(calls[1].role).toBe("advisor");
    expect(report.synthesis?.summary).toBe("One target is evidenced.");
    expect(memory.dream.lessons[0].topic).toBe("Values");

    const next = fakeRuntime();
    await orchestrate({ ...mission, id: "m2" }, {
      runtime: next.runtime,
      memory,
    });
    expect(next.calls[0].prompt).toContain("Leave undisclosed values out.");
    expect(next.calls.find((c) => c.operation === "work")?.prompt).toContain(
      "Leave undisclosed values out.",
    );
  });

  it("retries failures, then fires and hires a replacement", async () => {
    const memory = createMemory();
    const { runtime, calls } = fakeRuntime({
      review: (_c, ids) => ({
        reviews: ids.map((taskId) => {
          const agent = memory.roster.agents.find((a) =>
            a.specialty.id === taskId
          );
          const bad = taskId === "dates" && agent?.generation === 1;
          return {
            taskId,
            score: bad ? 30 : 90,
            feedback: bad ? "Dates are unsupported" : "ok",
          };
        }),
      }),
    });
    const report = await orchestrate(mission, { runtime, memory });
    expect(report.run.status).toBe("complete");
    expect(report.run.rounds).toHaveLength(3);
    expect(report.run.rounds[0].retrying).toEqual(["dates"]);
    expect(report.run.rounds[1].staffing[0]).toMatchObject({
      firedId: "dates-g1",
      hiredId: "dates-g2",
    });
    const hired = memory.roster.agents.find((a) => a.id === "dates-g2");
    expect(hired?.profileId).not.toBe(report.run.staffing[0].firedProfileId);
    expect(hired?.coaching[0]).toContain("Dates are unsupported");
    expect(memory.roster.agents).toHaveLength(20);
    expect(calls.filter((c) => c.operation === "work").length).toBe(22);
    expect(renderReport(report)).toContain("hired dates-g2");
  });

  it("adopts supported counsel and declines the rest", async () => {
    const memory = createMemory();
    let advised = 0;
    const { runtime } = fakeRuntime({
      work: (call) =>
        call.agentId === "scope-g1"
          ? { ...good, findings: [{ claim: "x", inputIds: ["elsewhere"] }] }
          : good,
      advise: () =>
        advised++ === 0
          ? {
            ...noAdvice,
            guidance: [{ taskId: "*", suggestion: "Quote inputs" }],
          }
          : {
            ...noAdvice,
            fire: [{ agentId: "scope-g1", reason: "Uncited" }, {
              agentId: "dream",
              reason: "no",
            }, { agentId: "dates-g1", reason: "no" }],
            hire: [{
              specialty: "scope",
              profileId: "anthropic-skeptic",
              reason: "Careful",
            }],
          },
    });
    const report = await orchestrate(mission, { runtime, memory });
    expect(report.initialAdvice?.decisions[0].adopted).toBe(true);
    const round = report.run.rounds[0];
    expect(round.staffing[0]).toMatchObject({
      firedId: "scope-g1",
      hiredProfileId: "anthropic-skeptic",
    });
    expect(round.decisions.filter((d) => d.kind === "fire" && !d.adopted))
      .toHaveLength(2);
    expect(report.run.status).toBe("complete");
  });

  it("rejects drifting work and withholds a drifting synthesis", async () => {
    const memory = createMemory();
    const { runtime } = fakeRuntime({
      "dream.integrity": (call, ids) =>
        call.prompt.includes('"synthesis"')
          ? {
            verdicts: [{
              taskId: "synthesis",
              aligned: false,
              detail: "Broadened scope",
            }],
          }
          : {
            verdicts: ids.map((taskId) => ({
              taskId,
              aligned: taskId !== "landscape",
              detail: "Off mission",
            })),
          },
    });
    const report = await orchestrate(mission, {
      runtime,
      memory,
      policy: { maxRounds: 2 },
    });
    expect(report.run.status).toBe("partial");
    expect(report.run.rounds[0].failures[0].kind).toBe("integrity");
    expect(report.synthesis).toBeNull();
    expect(memory.dream.drifts.some((d) => d.specialty === "synthesis")).toBe(
      true,
    );
    expect(report.run.charter.invariants).toEqual(
      expect.arrayContaining([...STANDING_INVARIANTS]),
    );
  });

  it("fails closed when the Dream keeper is unavailable", async () => {
    const { runtime } = fakeRuntime({
      "dream.integrity": () => {
        throw new Error("broken");
      },
    });
    const report = await orchestrate(mission, {
      runtime,
      memory: createMemory(),
    });
    expect(report.run.status).toBe("halted");
    expect(report.run.tasks.every((t) => t.status === "unresolved")).toBe(true);
  });

  it("does not restaff during outages, budget stops, or cancellation", async () => {
    const outage = fakeRuntime({
      work: () => {
        throw new Error("insufficient credits");
      },
    });
    const stopped = await orchestrate(mission, {
      runtime: outage.runtime,
      memory: createMemory(),
    });
    expect(stopped.run.status).toBe("halted");
    expect(stopped.run.staffing).toHaveLength(0);
    expect(outage.calls.filter((c) => c.operation === "work").length)
      .toBeLessThan(20);

    const flaky = fakeRuntime({
      work: () => {
        throw new Error("boom");
      },
    });
    const allFailed = await orchestrate(mission, {
      runtime: flaky.runtime,
      memory: createMemory(),
      policy: { failuresBeforeFire: 1 },
    });
    expect(allFailed.run.haltReason).toMatch(/outage/);
    expect(allFailed.run.staffing).toHaveLength(0);

    const costly = fakeRuntime({}, 0.1);
    const capped = await orchestrate(mission, {
      runtime: costly.runtime,
      memory: createMemory(),
      policy: { maxCostUsd: 1 },
    });
    expect(capped.run.status).toBe("halted");
    expect(capped.run.haltReason).toMatch(/Cost limit/);

    const controller = new AbortController();
    const cancel = fakeRuntime({
      work: () => {
        controller.abort();
        return good;
      },
    });
    const aborted = await orchestrate(mission, {
      runtime: cancel.runtime,
      memory: createMemory(),
      signal: controller.signal,
    });
    expect(aborted.run.status).toBe("aborted");
    expect(aborted.run.staffing).toHaveLength(0);
  });

  it("refills seats that cannot read an assigned document", async () => {
    const { runtime } = fakeRuntime({ plan: () => ({ tasks: [] }) });
    const report = await orchestrate(
      {
        ...mission,
        inputs: [...inputs, {
          id: "filing",
          modality: "document",
          mediaType: "application/pdf",
          data: PDF,
        }],
      },
      { runtime, memory: createMemory() },
    );
    expect(report.run.staffing.length).toBeGreaterThan(0);
    expect(
      report.run.staffing.every((e) =>
        e.round === 0 && e.firedProfileId === "xai-direct"
      ),
    ).toBe(true);
  });

  it("checks grounding on text-only tasks", async () => {
    const { runtime } = fakeRuntime({
      work: () => ({
        ...good,
        summary: "The acquisition target was valued at $40M last year.",
      }),
    });
    const report = await orchestrate(
      {
        ...mission,
        tasks: [{
          id: "t",
          specialty: "dates",
          instruction: "Review",
          inputIds: ["deals"],
        }],
      },
      { runtime, memory: createMemory(), policy: { maxRounds: 1 } },
    );
    expect(report.run.status).toBe("failed");
    expect(report.run.rounds[0].failures[0].detail).toMatch(/Not found/);
  });
});

describe("persistence, Dream context, and runtime", () => {
  it("round-trips memory and merges repeated lessons", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "orchestra-"));
    try {
      const memory = createMemory();
      const entry = { missionId: "a", objective: "o", status: "complete" };
      consolidateDream(memory.dream, entry, [{
        topic: "Scope",
        lesson: "One",
      }]);
      consolidateDream(memory.dream, entry, [{
        topic: "scope",
        lesson: "Two",
      }]);
      saveMemory(dir, memory);
      const loaded = loadMemory(dir);
      expect(loaded.dream.lessons).toEqual([{
        topic: "scope",
        lesson: "Two",
        missionId: "a",
        confirmations: 2,
      }]);
      expect(loaded.roster.agents).toHaveLength(20);
    } finally {
      rmSync(dir, { recursive: true });
    }
    const dream = createDreamContext();
    consolidateDream(dream, {
      missionId: "a",
      objective: "o",
      status: "complete",
    }, [{ topic: "keep", lesson: "x" }, { topic: "keep", lesson: "y" }]);
    consolidateDream(dream, {
      missionId: "b",
      objective: "o",
      status: "complete",
    }, Array.from({ length: 50 }, (_, i) => ({ topic: `t${i}`, lesson: "l" })));
    expect(dream.lessons).toHaveLength(40);
    expect(dream.lessons[0].topic).toBe("keep");
  });

  it("classifies execution errors", () => {
    const api = (statusCode: number) =>
      new APICallError({
        message: "x",
        url: "u",
        requestBodyValues: {},
        statusCode,
      });
    expect(classifyError(api(401)).kind).toBe("systemic");
    expect(classifyError(api(429)).kind).toBe("transient");
    expect(classifyError(new Error("nope")).kind).toBe("error");
    expect(classifyError(new Error("nope"), AbortSignal.abort()).kind).toBe(
      "aborted",
    );
  });

  it("sends images and PDFs through the inference path", async () => {
    const fake = fakeRuntime().runtime;
    const fileTypes: string[] = [];
    const model = new MockLanguageModelV3({
      doGenerate: async (options) => {
        const system = options.prompt.find((m) =>
          m.role === "system"
        )?.content ?? "";
        const user = options.prompt.find((m) => m.role === "user");
        const parts = user?.content ?? [];
        for (const part of parts) {
          if (part.type === "file") {
            fileTypes.push(part.mediaType);
          }
        }
        const prompt = parts.flatMap((p) => (p.type === "text" ? [p.text] : []))
          .join("\n");
        const operation: Operation = system.includes("Dream keeper")
          ? (prompt.includes("Give a verdict")
            ? "dream.integrity"
            : prompt.includes("Outcome:")
            ? "dream.consolidate"
            : "dream.recall")
          : system.includes("independent advisor")
          ? "advise"
          : system.includes("specialist subagent")
          ? "work"
          : prompt.includes("Review each task")
          ? "review"
          : prompt.includes("Synthesize these")
          ? "synthesize"
          : "plan";
        const data = await fake.invoke({
          role: "worker",
          agentId: "x",
          operation,
          profile: {
            id: "x",
            model: "openai",
            modalities: [],
            temperature: 0,
            strategy: "",
          },
          system,
          prompt,
          media: [],
          schema: z.unknown(),
        });
        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
          finishReason: { unified: "stop", raw: undefined },
          usage: {
            inputTokens: {
              total: 100,
              noCache: 100,
              cacheRead: undefined,
              cacheWrite: undefined,
            },
            outputTokens: { total: 50, text: 50, reasoning: undefined },
          },
          warnings: [],
        };
      },
    });
    const report = await orchestrate(
      {
        ...mission,
        inputs: [...inputs, {
          id: "filing",
          modality: "document",
          mediaType: "application/pdf",
          data: PDF,
        }],
      },
      {
        runtime: createInferenceRuntime({ override: model }),
        memory: createMemory(),
      },
    );
    expect(report.run.status).toBe("complete");
    expect(fileTypes).toContain("image/png");
    expect(fileTypes).toContain("application/pdf");
  });
});
