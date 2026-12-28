/**
 * Run the multimodal orchestration layer.
 * @see docs/ORCHESTRATION.md
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { z } from "zod";
import { verifiedDealsInput } from "../src/lib/ai/orchestration/datasetInput";
import {
  consolidateDream,
  createCharter,
  renderCharter,
  renderDreamMemory,
} from "../src/lib/ai/orchestration/dream";
import {
  loadMissionInput,
  type MissionInput,
} from "../src/lib/ai/orchestration/modalities";
import {
  type Mission,
  orchestrate,
  validateMission,
  workerBrief,
} from "../src/lib/ai/orchestration/orchestrator";
import {
  type MissionReport,
  renderReport,
  snapshotRoster,
  summarizeRound,
} from "../src/lib/ai/orchestration/report";
import { getProfile, PROFILES } from "../src/lib/ai/orchestration/roster";
import {
  createInferenceRuntime,
  gatewayModelFor,
} from "../src/lib/ai/orchestration/runtime";
import {
  adviceSchema,
  dreamBriefSchema,
  workerOutputSchema,
} from "../src/lib/ai/orchestration/schemas";
import {
  loadMemory,
  saveMemory,
  writeJson,
} from "../src/lib/ai/orchestration/store";
import {
  closeRound,
  defaultTasks,
  type MissionRun,
  nextAssignments,
  openRun,
  type OrchestraMemory,
  type Outcome,
  resolvePolicy,
  scoreRound,
} from "../src/lib/ai/orchestration/supervisor";

const missionFileSchema = z.strictObject({
  id: z.string(),
  objective: z.string(),
  invariants: z.array(z.string()).max(20).optional(),
  useDataset: z.boolean().optional(),
  inputs: z.array(z.union([
    z.strictObject({ id: z.string(), path: z.string() }),
    z.strictObject({ id: z.string(), text: z.string() }),
    z.strictObject({ id: z.string(), data: z.unknown() }),
  ])).default([]),
  tasks: z.array(z.strictObject({
    id: z.string(),
    specialty: z.string(),
    instruction: z.string(),
    inputIds: z.array(z.string()).optional(),
  })).optional(),
});

const outcomeSchema = z.strictObject({
  taskId: z.string(),
  output: workerOutputSchema.optional(),
  error: z.strictObject({
    kind: z.enum(["error", "transient", "systemic", "aborted"]),
    detail: z.string(),
  }).optional(),
  evaluation: z.strictObject({
    score: z.number().min(0).max(100),
    feedback: z.string(),
    aligned: z.boolean(),
    integrityDetail: z.string(),
  }).optional(),
});

const roundFileSchema = z.strictObject({
  outcomes: z.array(outcomeSchema),
  advice: adviceSchema.optional(),
  lessons: z.array(z.object({ topic: z.string(), lesson: z.string() }))
    .optional(),
});

interface AssistedRun {
  missionFile: string;
  run: MissionRun;
}

const USAGE = `Usage:
  npm run orchestra -- roster
  npm run orchestra -- status
  npm run orchestra -- run <mission.json> [--rounds N] [--concurrency N] [--budget USD]
  npm run orchestra -- open <mission.json> [--brief brief.json]
  npm run orchestra -- settle <round.json>
  npm run orchestra -- cancel
State lives in .orchestra/ or --state <dir>.`;

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

function readMission(file: string): Mission {
  const spec = missionFileSchema.parse(readJson(file));
  const base = path.dirname(file);
  const inputs: MissionInput[] = spec.inputs.map((input) => {
    if ("path" in input) {
      return loadMissionInput(input.id, path.resolve(base, input.path));
    }
    if ("text" in input) {
      return {
        id: input.id,
        modality: "text",
        mediaType: "text/plain",
        text: input.text,
      };
    }
    return {
      id: input.id,
      modality: "data",
      mediaType: "application/json",
      text: JSON.stringify(input.data),
    };
  });
  if (spec.useDataset) inputs.push(verifiedDealsInput());
  const mission: Mission = {
    id: spec.id,
    objective: spec.objective,
    invariants: spec.invariants,
    inputs,
    tasks: spec.tasks?.map((task) => ({
      ...task,
      inputIds: task.inputIds ?? inputs.map((input) => input.id),
    })),
  };
  validateMission(mission);
  return mission;
}

function saveReport(dir: string, report: MissionReport): string {
  const out = path.join(dir, "missions", report.run.missionId);
  mkdirSync(out, { recursive: true });
  writeJson(path.join(out, "report.json"), report);
  const markdown = path.join(out, "report.md");
  writeFileSync(markdown, renderReport(report));
  return markdown;
}

function printAssignments(run: MissionRun, memory: OrchestraMemory): void {
  const assignments = nextAssignments(run, memory.roster).map(
    ({ task, agent }) => {
      const profile = getProfile(agent.profileId);
      return {
        taskId: task.id,
        agentId: agent.id,
        profileId: profile.id,
        strategy: profile.strategy,
        coaching: agent.coaching,
        inputIds: task.inputIds,
        brief: workerBrief(run, { task, agent }),
      };
    },
  );
  console.log(JSON.stringify(
    {
      missionId: run.missionId,
      round: run.rounds.length + 1,
      passScore: run.policy.passScore,
      dream: renderCharter(run.charter),
      dreamMemory: renderDreamMemory(memory.dream),
      candidateProfiles: PROFILES.map((p) => ({
        id: p.id,
        model: p.model,
        strategy: p.strategy,
      })),
      assignments,
    },
    null,
    2,
  ));
}

function finish(
  dir: string,
  report: MissionReport,
  memory: OrchestraMemory,
): void {
  saveMemory(dir, memory);
  const file = saveReport(dir, report);
  console.log(
    `Mission ${report.run.missionId}: ${report.run.status}. Report: ${file}`,
  );
  process.exitCode = report.run.status === "complete" ? 0 : 1;
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      state: { type: "string", default: ".orchestra" },
      rounds: { type: "string" },
      concurrency: { type: "string" },
      budget: { type: "string" },
      brief: { type: "string" },
    },
  });
  const [command, arg] = positionals;
  const dir = path.resolve(values.state);
  const memory = loadMemory(dir);
  const assistedFile = path.join(dir, "assisted.json");
  const policy = resolvePolicy({
    ...(values.rounds ? { maxRounds: Number(values.rounds) } : {}),
    ...(values.concurrency ? { concurrency: Number(values.concurrency) } : {}),
    ...(values.budget ? { maxCostUsd: Number(values.budget) } : {}),
  });
  const needArg = () => {
    if (!arg) throw new Error(USAGE);
    return path.resolve(arg);
  };
  const requireIdle = () => {
    if (existsSync(assistedFile)) {
      throw new Error(
        "An assisted mission is open. Settle or cancel it first.",
      );
    }
  };

  switch (command) {
    case "roster":
      for (const agent of memory.roster.agents) {
        const profile = getProfile(agent.profileId);
        console.log(
          `${agent.id.padEnd(26)} ${profile.id.padEnd(24)} ${
            gatewayModelFor(profile.model)
          }  [${profile.modalities.join(", ")}] ${agent.specialty.focus}`,
        );
      }
      return;
    case "status":
      console.log(JSON.stringify(
        {
          team: snapshotRoster(memory.roster),
          staffing: memory.roster.history.slice(-20),
          dream: memory.dream,
          openAssistedMission: existsSync(assistedFile),
        },
        null,
        2,
      ));
      return;
    case "run": {
      requireIdle();
      const mission = readMission(needArg());
      const runtime = createInferenceRuntime();
      // Some models ignore sampling settings; keep round output readable.
      (globalThis as { AI_SDK_LOG_WARNINGS?: boolean }).AI_SDK_LOG_WARNINGS =
        false;
      const controller = new AbortController();
      process.once("SIGINT", () => controller.abort());
      const report = await orchestrate(mission, {
        runtime,
        memory,
        policy,
        signal: controller.signal,
        onRound: (round) => {
          console.error(summarizeRound(round));
          for (const e of round.staffing) {
            console.error(
              `  fired ${e.firedId}, hired ${e.hiredId} (${e.hiredProfileId}): ${e.reason}`,
            );
          }
          saveMemory(dir, memory);
        },
      });
      finish(dir, report, memory);
      return;
    }
    case "open": {
      requireIdle();
      const missionFile = needArg();
      const mission = readMission(missionFile);
      const brief = values.brief
        ? dreamBriefSchema.parse(readJson(values.brief))
        : { brief: mission.objective, watchFor: [] };
      const charter = createCharter(memory.dream, mission, brief);
      const run = openRun(
        memory.roster,
        charter,
        mission.inputs.map(({ id, modality }) => ({ id, modality })),
        mission.tasks ??
          defaultTasks(
            memory.roster,
            mission.objective,
            mission.inputs.map((i) => i.id),
          ),
        policy,
      );
      saveMemory(dir, memory);
      writeJson(assistedFile, { missionFile, run } satisfies AssistedRun);
      printAssignments(run, memory);
      return;
    }
    case "settle": {
      if (!existsSync(assistedFile)) {
        throw new Error("No assisted mission is open");
      }
      const { missionFile, run } = readJson(assistedFile) as AssistedRun;
      const mission = readMission(missionFile);
      const round = roundFileSchema.parse(readJson(needArg()));
      const outcomes: Outcome[] = round.outcomes;
      const judged = scoreRound(run, memory, outcomes, mission.inputs);
      const report = closeRound(run, memory, judged, round.advice ?? null);
      console.error(summarizeRound(report));
      console.error(
        JSON.stringify(
          { staffing: report.staffing, decisions: report.decisions },
          null,
          2,
        ),
      );
      if (run.status === "running") {
        saveMemory(dir, memory);
        writeJson(assistedFile, { missionFile, run } satisfies AssistedRun);
        printAssignments(run, memory);
        return;
      }
      consolidateDream(memory.dream, {
        missionId: run.missionId,
        objective: run.charter.objective,
        status: run.status,
      }, round.lessons ?? []);
      rmSync(assistedFile);
      finish(dir, {
        provenance: "candidate_unreviewed",
        run,
        initialAdvice: null,
        synthesis: null,
        notices: [
          "Assisted mission: outcomes, reviews, and counsel came from an external coordinator.",
        ],
        costUsd: 0,
        roster: snapshotRoster(memory.roster),
      }, memory);
      return;
    }
    case "cancel":
      rmSync(assistedFile, { force: true });
      console.log("Assisted mission closed.");
      return;
    default:
      throw new Error(USAGE);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
