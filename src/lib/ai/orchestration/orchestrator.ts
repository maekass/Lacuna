/** Model-driven supervision of the 20-agent team. */

import type { z } from "zod";
import type { InferenceMedia } from "@/lib/ai/inference";
import { weighAdvice } from "./advisor";
import {
  consolidateDream,
  createCharter,
  missionInvariants,
  recordDrift,
  renderCharter,
  renderDreamMemory,
} from "./dream";
import {
  type MissionInput,
  toPromptInputs,
  validateMissionInputs,
} from "./modalities";
import {
  ADVISOR_SYSTEM,
  DREAM_SYSTEM,
  ORCHESTRATOR_SYSTEM,
  workerSystem,
} from "./prompts";
import { type MissionReport, snapshotRoster } from "./report";
import {
  ADVISOR_PROFILE,
  type AgentProfile,
  DREAM_PROFILE,
  getProfile,
  ORCHESTRATOR_PROFILE,
  PROFILES,
  type TeamAgent,
} from "./roster";
import { type AgentRuntime, classifyError, type Operation } from "./runtime";
import {
  type Advice,
  adviceSchema,
  consolidationSchema,
  dreamBriefSchema,
  integritySchema,
  planSchema,
  reviewSchema,
  type Synthesis,
  synthesisSchema,
  workerOutputSchema,
} from "./schemas";
import {
  type Assignment,
  closeRound,
  defaultTasks,
  haltRun,
  type MissionRun,
  nextAssignments,
  openRun,
  type OrchestraMemory,
  type Outcome,
  type Policy,
  resolvePolicy,
  type RoundReport,
  scoreRound,
  type TaskSpec,
  validateOutput,
} from "./supervisor";

export interface Mission {
  id: string;
  objective: string;
  invariants?: string[];
  inputs: MissionInput[];
  tasks?: TaskSpec[];
}

export interface OrchestrateOptions {
  runtime: AgentRuntime;
  memory: OrchestraMemory;
  policy?: Partial<Policy>;
  signal?: AbortSignal;
  onRound?: (round: RoundReport, run: MissionRun) => void | Promise<void>;
}

/** Brief given to one team member for a task. */
export function workerBrief(
  run: MissionRun,
  { task, agent }: Assignment,
): string {
  return [
    renderCharter(run.charter),
    `Task ${task.id} (${agent.specialty.id}), attempt ${
      task.attempts + 1
    }: ${task.instruction}`,
    ...(task.notes.length
      ? ["Corrections:", ...task.notes.map((n) => `- ${n}`)]
      : []),
  ].join("\n");
}

async function pool<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, lane),
  );
  return results;
}

const ROLES = {
  orchestrator: { profile: ORCHESTRATOR_PROFILE, system: ORCHESTRATOR_SYSTEM },
  advisor: { profile: ADVISOR_PROFILE, system: ADVISOR_SYSTEM },
  dream: { profile: DREAM_PROFILE, system: DREAM_SYSTEM },
} satisfies Record<string, { profile: AgentProfile; system: string }>;

function describeAgent(agent: TeamAgent): string {
  const s = agent.stats;
  return `${agent.id} profile=${agent.profileId} attempts=${s.attempts} passes=${s.passes} score=${
    Math.round(s.score)
  } streak=${s.consecutiveFailures}`;
}

/** Run one mission: plan, supervise rounds, restaff, synthesize, and remember. */
export async function orchestrate(
  mission: Mission,
  options: OrchestrateOptions,
): Promise<MissionReport> {
  const { runtime, memory, signal } = options;
  const policy = resolvePolicy(options.policy);
  validateMission(mission);
  const notices: string[] = [];
  const all = toPromptInputs(mission.inputs);

  const ask = <S extends z.ZodType>(
    role: keyof typeof ROLES,
    operation: Operation,
    schema: S,
    prompt: string,
    media: readonly InferenceMedia[] = all.media,
  ) =>
    runtime.invoke({
      role,
      agentId: role,
      operation,
      profile: ROLES[role].profile,
      system: ROLES[role].system,
      prompt,
      media,
      schema,
      signal,
    });

  const advise = async (situation: string): Promise<Advice | null> => {
    try {
      return await ask(
        "advisor",
        "advise",
        adviceSchema,
        [
          situation,
          `Candidate profiles: ${
            PROFILES.map((p) => `${p.id} (${p.strategy})`).join("; ")
          }`,
          `Team:\n${memory.roster.agents.map(describeAgent).join("\n")}`,
        ].join("\n\n"),
        [],
      );
    } catch (error) {
      const failure = classifyError(error, signal);
      if (failure.kind === "systemic" || failure.kind === "aborted") {
        throw error;
      }
      notices.push(`Advisor unavailable: ${failure.detail}`);
      return null;
    }
  };

  const memoryText = renderDreamMemory(memory.dream);
  const invariants = missionInvariants(mission.invariants);
  const missionText =
    `Mission ${mission.id}: ${mission.objective}\nInvariants:\n${
      invariants.map((i) => `- ${i}`).join("\n")
    }`;
  // Fail closed: no mission starts without the Dream keeper.
  const brief = await ask(
    "dream",
    "dream.recall",
    dreamBriefSchema,
    `${memoryText}\n\n${missionText}\n\nInputs:\n${all.text}`,
  );
  const charter = createCharter(memory.dream, mission, brief);
  const charterText = renderCharter(charter);
  const initial = await advise(
    `${charterText}\n\nThe mission has not been planned yet.`,
  );

  let specs = mission.tasks;
  if (!specs) {
    const seats = memory.roster.agents.map((a) =>
      `- ${a.specialty.id}: ${a.specialty.focus}`
    );
    const fallback = defaultTasks(
      memory.roster,
      mission.objective,
      mission.inputs.map((i) => i.id),
    );
    try {
      const plan = await ask(
        "orchestrator",
        "plan",
        planSchema,
        [
          charterText,
          initial
            ? `Advisor: ${initial.summary}\nRisks: ${initial.risks.join("; ")}`
            : "",
          `Give each of these specialties one task:\n${seats.join("\n")}`,
          `Inputs:\n${all.text}`,
        ].join("\n\n"),
      );
      const known = new Set(mission.inputs.map((i) => i.id));
      specs = fallback.map((task) => {
        const planned = plan.tasks.find((t) => t.specialty === task.specialty);
        const inputIds = planned?.inputIds.filter((id) => known.has(id)) ?? [];
        if (!planned?.instruction.trim()) return task;
        return {
          ...task,
          instruction: planned.instruction,
          inputIds: inputIds.length ? inputIds : task.inputIds,
        };
      });
    } catch (error) {
      const failure = classifyError(error, signal);
      if (failure.kind === "systemic" || failure.kind === "aborted") {
        throw error;
      }
      notices.push(`Planning failed, using default tasks: ${failure.detail}`);
      specs = fallback;
    }
  }

  const run = openRun(
    memory.roster,
    charter,
    mission.inputs.map(({ id, modality }) => ({ id, modality })),
    specs,
    policy,
  );
  const ids = new Set(run.tasks.map((t) => t.id));
  const weighed = initial
    ? weighAdvice(initial, {
      agents: memory.roster.agents,
      pendingTaskIds: ids,
      failedTaskIds: new Set(),
      round: 0,
      progressed: false,
    })
    : null;
  if (weighed) {
    for (const task of run.tasks) {
      task.notes = (weighed.guidance.get(task.id) ?? []).slice(0, 2);
    }
    // Before any work, a pre-mission fire suggestion has no evidence from this mission.
    for (const decision of weighed.decisions) {
      if (decision.kind === "fire" && decision.adopted) {
        decision.adopted = false;
        decision.reason = "Staffing changes wait for this mission's results";
      }
    }
  }

  const overBudget = () => runtime.spentUsd() >= policy.maxCostUsd;
  while (run.status === "running") {
    if (signal?.aborted) {
      haltRun(run, "aborted", "Cancelled by the caller");
      break;
    }
    if (overBudget()) {
      haltRun(run, "halted", `Cost limit of $${policy.maxCostUsd} reached`);
      break;
    }
    const assignments = nextAssignments(run, memory.roster);
    let tripped: string | null = null;
    const outcomes = await pool(
      assignments,
      policy.concurrency,
      async (assignment): Promise<Outcome> => {
        const { task, agent } = assignment;
        if (!tripped && overBudget()) {
          tripped = `Cost limit of $${policy.maxCostUsd} reached`;
        }
        if (tripped) {
          return {
            taskId: task.id,
            error: { kind: "systemic", detail: tripped },
          };
        }
        const inputs = mission.inputs.filter((i) =>
          task.inputIds.includes(i.id)
        );
        const prompt = toPromptInputs(inputs);
        const profile = getProfile(agent.profileId);
        try {
          const output = await runtime.invoke({
            role: "worker",
            agentId: agent.id,
            operation: "work",
            profile,
            system: workerSystem({
              focus: agent.specialty.focus,
              strategy: profile.strategy,
              coaching: agent.coaching,
            }),
            prompt: `${
              workerBrief(run, assignment)
            }\n\nInputs:\n${prompt.text}`,
            media: prompt.media,
            schema: workerOutputSchema,
            signal,
          });
          return { taskId: task.id, output };
        } catch (error) {
          const failure = classifyError(error, signal);
          if (failure.kind === "systemic") tripped ??= failure.detail;
          return { taskId: task.id, error: failure };
        }
      },
    );
    const reviewable = assignments.flatMap((assignment) => {
      const outcome = outcomes.find((o) => o.taskId === assignment.task.id);
      return outcome?.output &&
          !validateOutput(assignment.task, outcome.output, mission.inputs)
        ? [{ assignment, outcome }]
        : [];
    });

    let halt: string | null = tripped;
    if (signal?.aborted) {
      haltRun(run, "aborted", "Cancelled by the caller");
      break;
    }

    if (reviewable.length > 0 && !halt) {
      const listing = JSON.stringify(
        reviewable.map(({ assignment, outcome }) => ({
          taskId: assignment.task.id,
          instruction: assignment.task.instruction,
          inputIds: assignment.task.inputIds,
          output: outcome.output,
        })),
      );
      const [reviews, verdicts] = await Promise.allSettled([
        ask(
          "orchestrator",
          "review",
          reviewSchema,
          `${charterText}\n\nReview each task:\n${listing}\n\nInputs:\n${all.text}`,
        ),
        ask(
          "dream",
          "dream.integrity",
          integritySchema,
          `${charterText}\n\n${memoryText}\n\nGive a verdict for each task:\n${listing}\n\nInputs:\n${all.text}`,
        ),
      ]);
      if (signal?.aborted) {
        haltRun(run, "aborted", "Cancelled by the caller");
        break;
      }
      if (verdicts.status === "rejected") {
        halt = `Dream keeper could not check integrity: ${
          classifyError(verdicts.reason).detail
        }`;
      } else if (reviews.status === "rejected") {
        halt = `Review failed: ${classifyError(reviews.reason).detail}`;
      } else {
        for (const { outcome } of reviewable) {
          const review = reviews.value.reviews.find((r) =>
            r.taskId === outcome.taskId
          );
          const verdict = verdicts.value.verdicts.find((v) =>
            v.taskId === outcome.taskId
          );
          if (!review || !verdict) continue;
          outcome.evaluation = {
            score: review.score,
            feedback: review.feedback,
            aligned: verdict.aligned,
            integrityDetail: verdict.detail,
          };
        }
      }
    }

    const judged = scoreRound(run, memory, outcomes, mission.inputs);
    const failed = judged.flatMap((j) => (j.failure ? [j.failure] : []));
    let advice: Advice | null = null;
    if (
      failed.length > 0 && !halt && !tripped && !signal?.aborted &&
      !overBudget()
    ) {
      try {
        advice = await advise(
          `${charterText}\n\nRound ${run.rounds.length + 1} failures:\n${
            JSON.stringify(failed)
          }\n` +
            `Passed: ${judged.length - failed.length} of ${judged.length}`,
        );
      } catch (error) {
        const failure = classifyError(error, signal);
        if (failure.kind === "aborted") {
          haltRun(run, "aborted", "Cancelled by the caller");
          break;
        }
        halt = `Infrastructure failure: ${failure.detail}`;
      }
    }
    const report = closeRound(run, memory, judged, advice, halt);
    await options.onRound?.(report, run);
  }

  let synthesis: Synthesis | null = null;
  const accepted = run.tasks.filter((t) => t.status === "passed");
  const canContinue = () =>
    !signal?.aborted && run.status !== "halted" && run.status !== "aborted" &&
    !overBudget();
  if (accepted.length > 0 && canContinue()) {
    try {
      const draft = await ask(
        "orchestrator",
        "synthesize",
        synthesisSchema,
        `${charterText}\n\nSynthesize these accepted results, keeping their input ids:\n${
          JSON.stringify(
            accepted.map((t) => ({ taskId: t.id, output: t.output })),
          )
        }\nUnresolved tasks: ${
          run.tasks.filter((t) => t.status !== "passed").map((t) => t.id).join(
            ", ",
          ) || "none"
        }`,
        [],
      );
      const known = new Set(mission.inputs.map((i) => i.id));
      const uncited = draft.findings.some((f) =>
        f.inputIds.length === 0 || f.inputIds.some((id) => !known.has(id))
      );
      const check = await ask(
        "dream",
        "dream.integrity",
        integritySchema,
        `${charterText}\n\nGive a verdict for the task with taskId "synthesis":\n${
          JSON.stringify(draft)
        }`,
        [],
      );
      const verdict = check.verdicts.find((v) => v.taskId === "synthesis");
      if (uncited) {
        notices.push(
          "Synthesis withheld: a finding lacks a valid input citation",
        );
      } else if (!verdict) {
        notices.push("Synthesis withheld: Dream keeper gave no verdict");
      } else if (!verdict.aligned) {
        notices.push(
          `Synthesis withheld by the Dream keeper: ${verdict.detail}`,
        );
        recordDrift(memory.dream, {
          missionId: mission.id,
          round: run.rounds.length,
          specialty: "synthesis",
          detail: verdict.detail,
        });
      } else synthesis = draft;
    } catch (error) {
      notices.push(
        `Synthesis unavailable: ${classifyError(error, signal).detail}`,
      );
    }
  }

  const failures = run.rounds.flatMap((r) => r.failures);
  let lessons: { topic: string; lesson: string }[] = [];
  if (canContinue()) {
    try {
      const consolidated = await ask(
        "dream",
        "dream.consolidate",
        consolidationSchema,
        `${charterText}\n\n${memoryText}\n\nOutcome: ${run.status}. Failures: ${
          JSON.stringify(failures.slice(0, 30))
        }\nStaffing: ${JSON.stringify(run.staffing)}\nSynthesis: ${
          synthesis?.summary ?? "none"
        }`,
        [],
      );
      lessons = consolidated.lessons.slice(0, 5);
    } catch (error) {
      notices.push(
        `Dream consolidation unavailable: ${
          classifyError(error, signal).detail
        }`,
      );
    }
  }
  consolidateDream(memory.dream, {
    missionId: mission.id,
    objective: mission.objective,
    status: run.status,
  }, lessons);

  return {
    provenance: "candidate_unreviewed",
    run,
    initialAdvice: initial && weighed
      ? { summary: initial.summary, decisions: weighed.decisions }
      : null,
    synthesis,
    notices,
    costUsd: runtime.spentUsd(),
    roster: snapshotRoster(memory.roster),
  };
}

/** Reject a mission that cannot be run. */
export function validateMission(mission: Mission): void {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(mission.id)) {
    throw new Error(
      "Mission id must be 1 to 64 letters, digits, dots, dashes, or underscores",
    );
  }
  if (mission.objective.trim().length < 10) {
    throw new Error("Mission objective is too short");
  }
  if (mission.objective.length > 4000) {
    throw new Error("Mission objective is too long");
  }
  validateMissionInputs(mission.inputs);
  if (mission.tasks && mission.tasks.length > 60) {
    throw new Error("A mission accepts at most 60 tasks");
  }
}
