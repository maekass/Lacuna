/**
 * Deterministic supervision shared by the model-driven orchestrator and by an
 * external coordinator: assignment, scoring, retries, and staffing.
 */

import { assessLlmOutput, checkGrounding } from "@/lib/ai/quality";
import { type AdviceDecision, weighAdvice } from "./advisor";
import { type DreamContext, type MissionCharter, recordDrift } from "./dream";
import { isTextInput, type MissionInput, type Modality } from "./modalities";
import {
  chooseReplacement,
  getProfile,
  recordAttempt,
  replaceAgent,
  type RosterState,
  type StaffingEvent,
  supports,
  type TeamAgent,
} from "./roster";
import type { Advice, WorkerOutput } from "./schemas";

export interface Policy {
  maxRounds: number;
  concurrency: number;
  passScore: number;
  failuresBeforeFire: number;
  lowScore: number;
  maxReplacements: number;
  maxCostUsd: number;
}

export const DEFAULT_POLICY: Policy = {
  maxRounds: 3,
  concurrency: 5,
  passScore: 70,
  failuresBeforeFire: 2,
  lowScore: 55,
  maxReplacements: 6,
  maxCostUsd: 5,
};

export type FailureKind =
  | "invalid"
  | "quality"
  | "integrity"
  | "error"
  | "transient"
  | "systemic"
  | "aborted"
  | "unreviewed";

export interface TaskSpec {
  id: string;
  specialty: string;
  instruction: string;
  inputIds: string[];
}

export interface TaskState extends TaskSpec {
  status: "pending" | "passed" | "unresolved" | "aborted";
  attempts: number;
  agentId: string;
  notes: string[];
  output: WorkerOutput | null;
  score: number | null;
  lastFailure: Failure | null;
}

export interface Failure {
  taskId: string;
  agentId: string;
  kind: FailureKind;
  detail: string;
}

export interface Outcome {
  taskId: string;
  output?: WorkerOutput;
  error?: {
    kind: "error" | "transient" | "systemic" | "aborted";
    detail: string;
  };
  evaluation?: {
    score: number;
    feedback: string;
    aligned: boolean;
    integrityDetail: string;
  };
}

export interface RoundReport {
  round: number;
  passed: string[];
  failures: Failure[];
  retrying: string[];
  staffing: StaffingEvent[];
  staffingNotes: string[];
  advice: string | null;
  decisions: AdviceDecision[];
}

export type RunStatus =
  | "running"
  | "complete"
  | "partial"
  | "failed"
  | "halted"
  | "aborted";

export interface MissionRun {
  missionId: string;
  charter: MissionCharter;
  policy: Policy;
  inputs: { id: string; modality: Modality }[];
  tasks: TaskState[];
  rounds: RoundReport[];
  status: RunStatus;
  haltReason: string | null;
  staffing: StaffingEvent[];
}

export interface OrchestraMemory {
  roster: RosterState;
  dream: DreamContext;
}

export interface Assignment {
  task: TaskState;
  agent: TeamAgent;
}

const BLAMELESS: ReadonlySet<FailureKind> = new Set([
  "transient",
  "systemic",
  "aborted",
  "unreviewed",
]);

/** Validate and fill in supervision policy. */
export function resolvePolicy(overrides: Partial<Policy> = {}): Policy {
  const policy = { ...DEFAULT_POLICY, ...overrides };
  const ints: (keyof Policy)[] = [
    "maxRounds",
    "concurrency",
    "failuresBeforeFire",
    "maxReplacements",
  ];
  for (const key of ints) {
    if (!Number.isInteger(policy[key]) || policy[key] < 0) {
      throw new Error(`Policy ${key} must be a non-negative integer`);
    }
  }
  if (policy.maxRounds < 1 || policy.maxRounds > 6) {
    throw new Error("Policy maxRounds must be between 1 and 6");
  }
  if (policy.concurrency < 1 || policy.concurrency > 20) {
    throw new Error("Policy concurrency must be between 1 and 20");
  }
  if (policy.failuresBeforeFire < 1) {
    throw new Error("Policy failuresBeforeFire must be at least 1");
  }
  for (const key of ["passScore", "lowScore"] as const) {
    if (!(policy[key] >= 0 && policy[key] <= 100)) {
      throw new Error(`Policy ${key} must be between 0 and 100`);
    }
  }
  if (!(policy.maxCostUsd > 0)) {
    throw new Error("Policy maxCostUsd must be positive");
  }
  return policy;
}

/** One default task for each seat on the team. */
export function defaultTasks(
  roster: RosterState,
  objective: string,
  inputIds: readonly string[],
): TaskSpec[] {
  return roster.agents.map((agent) => ({
    id: agent.specialty.id,
    specialty: agent.specialty.id,
    instruction:
      `${agent.specialty.focus}. Apply this to the mission: ${objective}`,
    inputIds: [...inputIds],
  }));
}

function seatAgent(roster: RosterState, specialty: string): TeamAgent {
  const agent = roster.agents.find((item) => item.specialty.id === specialty);
  if (!agent) throw new Error(`No team seat for specialty ${specialty}`);
  return agent;
}

/** Modalities needed by a set of input ids. */
export function taskModalities(
  inputs: MissionRun["inputs"],
  inputIds: readonly string[],
): Modality[] {
  return [
    ...new Set(
      inputs.filter((input) => inputIds.includes(input.id)).map((i) =>
        i.modality
      ),
    ),
  ];
}

/** Open a mission run and make sure each assigned seat can read its inputs. */
export function openRun(
  roster: RosterState,
  charter: MissionCharter,
  inputs: MissionRun["inputs"],
  specs: readonly TaskSpec[],
  policy: Policy,
): MissionRun {
  if (specs.length === 0) throw new Error("A mission needs at least one task");
  const known = new Set(inputs.map((input) => input.id));
  const taskIds = new Set<string>();
  const staffing: StaffingEvent[] = [];
  const tasks: TaskState[] = specs.map((spec) => {
    if (!spec.id.trim() || taskIds.has(spec.id)) {
      throw new Error(`Invalid or duplicate task id: ${spec.id}`);
    }
    taskIds.add(spec.id);
    if (!spec.instruction.trim()) {
      throw new Error(`Task ${spec.id} has no instruction`);
    }
    const inputIds = [...new Set(spec.inputIds)];
    if (inputIds.length === 0 || inputIds.some((id) => !known.has(id))) {
      throw new Error(`Task ${spec.id} references missing inputs`);
    }
    seatAgent(roster, spec.specialty);
    return {
      ...spec,
      inputIds,
      status: "pending",
      attempts: 0,
      agentId: "",
      notes: [],
      output: null,
      score: null,
      lastFailure: null,
    };
  });

  for (const specialty of new Set(tasks.map((task) => task.specialty))) {
    let agent = seatAgent(roster, specialty);
    const seatTasks = tasks.filter((task) => task.specialty === specialty);
    const needed = taskModalities(inputs, seatTasks.flatMap((t) => t.inputIds));
    if (!supports(getProfile(agent.profileId), needed)) {
      const profile = chooseReplacement(roster, agent, needed);
      if (!profile) {
        throw new Error(
          `No candidate for ${specialty} reads ${needed.join(", ")}`,
        );
      }
      staffing.push(replaceAgent(roster, agent, profile, {
        missionId: charter.missionId,
        round: 0,
        reason: `Needs a profile that reads ${needed.join(", ")}`,
        lesson: `This seat handles ${needed.join(", ")} inputs.`,
      }));
      agent = seatAgent(roster, specialty);
    }
    for (const task of seatTasks) task.agentId = agent.id;
  }

  return {
    missionId: charter.missionId,
    charter,
    policy,
    inputs: inputs.map((input) => ({ ...input })),
    tasks,
    rounds: [],
    status: "running",
    haltReason: null,
    staffing,
  };
}

/** Work to perform in the next round. */
export function nextAssignments(
  run: MissionRun,
  roster: RosterState,
): Assignment[] {
  if (run.status !== "running") return [];
  return run.tasks.filter((task) => task.status === "pending").map((task) => ({
    task,
    agent: seatAgent(roster, task.specialty),
  }));
}

/** Flatten worker output for checks and reviews. */
export function outputText(output: WorkerOutput): string {
  return [
    output.summary,
    ...output.findings.map((f) => f.claim),
    ...output.gaps,
  ].join("\n");
}

/** Deterministic checks a worker output must pass before review. */
export function validateOutput(
  task: TaskSpec,
  output: WorkerOutput,
  inputs: readonly MissionInput[],
): string | null {
  if (output.summary.trim().length < 20) return "Summary is too short";
  if (output.findings.length === 0 && output.gaps.length === 0) {
    return "Output has neither findings nor gaps";
  }
  for (const finding of output.findings) {
    if (!finding.claim.trim()) return "A finding has an empty claim";
    if (finding.inputIds.length === 0) return "A finding cites no input";
    const unknown = finding.inputIds.find((id) => !task.inputIds.includes(id));
    if (unknown) {
      return `A finding cites an input outside this task: ${unknown}`;
    }
  }
  const text = outputText(output);
  const { quality } = assessLlmOutput(text, {
    feature: "orchestration",
    modelId: "orchestration",
  });
  if (quality.flags.adviceRisk) {
    return "Output reads as investment or clinical advice";
  }
  const assigned = inputs.filter((input) => task.inputIds.includes(input.id));
  const texts = assigned.filter(isTextInput);
  if (assigned.length > 0 && texts.length === assigned.length) {
    const grounding = checkGrounding(text, texts.map((i) => i.text).join("\n"));
    if (!grounding.ok) {
      return `Not found in the inputs: ${
        grounding.missing.slice(0, 5).join(", ")
      }`;
    }
  }
  return null;
}

function clampScore(score: number): number {
  return Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;
}

interface Judged {
  task: TaskState;
  agent: TeamAgent;
  outcome: Outcome;
  failure: Failure | null;
  score: number;
}

function judge(
  task: TaskState,
  agent: TeamAgent,
  outcome: Outcome | undefined,
  inputs: readonly MissionInput[],
  policy: Policy,
): Judged {
  const fail = (kind: FailureKind, detail: string, score = 0): Judged => ({
    task,
    agent,
    outcome: outcome ?? { taskId: task.id },
    failure: { taskId: task.id, agentId: agent.id, kind, detail },
    score,
  });
  if (!outcome) return fail("unreviewed", "No outcome was reported");
  if (outcome.error) return fail(outcome.error.kind, outcome.error.detail);
  if (!outcome.output) return fail("invalid", "No output was produced");
  const invalid = validateOutput(task, outcome.output, inputs);
  if (invalid) return fail("invalid", invalid);
  const evaluation = outcome.evaluation;
  if (!evaluation) return fail("unreviewed", "Output was not evaluated");
  const score = clampScore(evaluation.score);
  if (!evaluation.aligned) {
    return fail(
      "integrity",
      evaluation.integrityDetail || "Drifted from the mission",
      score,
    );
  }
  if (score < policy.passScore) {
    return fail(
      "quality",
      evaluation.feedback || "Below the pass score",
      score,
    );
  }
  return { task, agent, outcome, failure: null, score };
}

/**
 * Score one round's outcomes onto tasks and agents. Call before asking the
 * advisor so counsel sees the updated record, then call `closeRound`.
 */
export function scoreRound(
  run: MissionRun,
  memory: OrchestraMemory,
  outcomes: readonly Outcome[],
  inputs: readonly MissionInput[],
): Judged[] {
  const assignments = nextAssignments(run, memory.roster);
  const byId = new Map(outcomes.map((o) => [o.taskId, o]));
  if (byId.size !== outcomes.length) {
    throw new Error("Duplicate outcome for a task");
  }
  const expected = new Set(assignments.map((a) => a.task.id));
  for (const id of byId.keys()) {
    if (!expected.has(id)) throw new Error(`Unexpected outcome for task ${id}`);
  }
  const round = run.rounds.length + 1;
  return assignments.map(({ task, agent }) => {
    const judged = judge(task, agent, byId.get(task.id), inputs, run.policy);
    task.attempts += 1;
    task.agentId = agent.id;
    const kind = judged.failure?.kind;
    if (!kind || !BLAMELESS.has(kind)) {
      recordAttempt(memory.roster, agent, {
        passed: !kind,
        score: judged.score,
        integrity: kind !== "integrity",
      });
    }
    if (kind === "integrity") {
      recordDrift(memory.dream, {
        missionId: run.missionId,
        round,
        specialty: task.specialty,
        detail: judged.failure?.detail ?? "",
      });
    }
    if (judged.failure) {
      task.lastFailure = judged.failure;
      task.output = null;
      task.score = null;
      if (kind === "aborted") task.status = "aborted";
    } else {
      task.status = "passed";
      task.output = judged.outcome.output ?? null;
      task.score = judged.score;
      task.lastFailure = null;
    }
    return judged;
  });
}

function fireReason(
  agent: TeamAgent,
  policy: Policy,
  advised: string | undefined,
): string | null {
  const { stats } = agent;
  if (stats.consecutiveFailures === 0) return null;
  if (advised !== undefined) return `Advisor: ${advised}`;
  if (stats.integrityFailures >= 2) {
    return `${stats.integrityFailures} mission integrity breaches`;
  }
  if (stats.consecutiveFailures >= policy.failuresBeforeFire) {
    return `${stats.consecutiveFailures} failures in a row`;
  }
  if (stats.attempts >= 3 && stats.score < policy.lowScore) {
    return `Average score ${
      Math.round(stats.score)
    } is below ${policy.lowScore}`;
  }
  return null;
}

function restaff(
  run: MissionRun,
  memory: OrchestraMemory,
  failures: readonly Failure[],
  advice: ReturnType<typeof weighAdvice> | null,
  round: number,
): { events: StaffingEvent[]; notes: string[] } {
  const events: StaffingEvent[] = [];
  const notes: string[] = [];
  const seen = new Set<string>();
  for (const failure of failures) {
    if (BLAMELESS.has(failure.kind) || seen.has(failure.agentId)) continue;
    seen.add(failure.agentId);
    const agent = memory.roster.agents.find((a) => a.id === failure.agentId);
    if (!agent) continue;
    const reason = fireReason(agent, run.policy, advice?.fire.get(agent.id));
    if (!reason) continue;
    const refills = run.staffing.filter((e) => e.round > 0).length;
    if (refills >= run.policy.maxReplacements) {
      notes.push(`${agent.id} kept: replacement limit reached`);
      continue;
    }
    const seatTasks = run.tasks.filter((t) =>
      t.specialty === agent.specialty.id
    );
    const needed = taskModalities(
      run.inputs,
      seatTasks.flatMap((t) => t.inputIds),
    );
    const profile = chooseReplacement(
      memory.roster,
      agent,
      needed,
      advice?.hire.get(agent.specialty.id),
    );
    if (!profile) {
      notes.push(`${agent.id} kept: no better candidate available`);
      continue;
    }
    const event = replaceAgent(memory.roster, agent, profile, {
      missionId: run.missionId,
      round,
      reason,
      lesson: `Avoid this earlier failure: ${failure.detail}`,
    });
    run.staffing.push(event);
    events.push(event);
  }
  return { events, notes };
}

function infrastructureHalt(judged: readonly Judged[]): string | null {
  const kinds = judged.map((j) => j.failure?.kind);
  const systemic = judged.find((j) => j.failure?.kind === "systemic");
  if (systemic) return `Infrastructure failure: ${systemic.failure?.detail}`;
  const transient =
    kinds.filter((k) => k === "transient" || k === "error").length;
  if (judged.length >= 3 && transient === judged.length) {
    return "Every agent in the round errored; treating it as an outage";
  }
  const unreviewed = kinds.filter((k) => k === "unreviewed").length;
  if (judged.length > 0 && unreviewed === judged.length) {
    return "No output in the round could be reviewed";
  }
  return null;
}

/**
 * Finish a scored round: apply counsel, restaff, and queue failed tasks for
 * another attempt.
 */
export function closeRound(
  run: MissionRun,
  memory: OrchestraMemory,
  judged: readonly Judged[],
  advice: Advice | null,
  halt: string | null = null,
): RoundReport {
  const round = run.rounds.length + 1;
  const failures = judged.flatMap((j) => (j.failure ? [j.failure] : []));
  const passed = judged.filter((j) => !j.failure).map((j) => j.task.id);
  const pending = run.tasks.filter((task) => task.status === "pending");
  const pendingIds = new Set(pending.map((task) => task.id));
  const weighed = advice
    ? weighAdvice(advice, {
      agents: memory.roster.agents,
      pendingTaskIds: pendingIds,
      failedTaskIds: new Set(failures.map((f) => f.taskId)),
      round,
      progressed: passed.length > 0,
    })
    : null;

  const outage = infrastructureHalt(judged);
  const staffing = outage
    ? { events: [], notes: ["Staffing unchanged during an outage"] }
    : restaff(run, memory, failures, weighed, round);

  for (const task of pending) {
    const failure = task.lastFailure;
    task.agentId = seatAgent(memory.roster, task.specialty).id;
    task.notes = [
      ...(failure
        ? [`Previous attempt failed (${failure.kind}): ${failure.detail}`]
        : []),
      ...(weighed?.guidance.get(task.id) ?? []),
    ].slice(0, 4);
  }

  const stopReason = halt ?? outage ??
    (weighed?.stop ? "Advisor recommended stopping after no progress" : null);
  const reason = stopReason ??
    (round >= run.policy.maxRounds
      ? `Retry limit of ${run.policy.maxRounds} rounds reached`
      : null);
  const report: RoundReport = {
    round,
    passed,
    failures,
    retrying: reason ? [] : pending.map((task) => task.id),
    staffing: staffing.events,
    staffingNotes: staffing.notes,
    advice: advice?.summary ?? null,
    decisions: weighed?.decisions ?? [],
  };
  run.rounds.push(report);

  if (pending.length === 0 || reason) {
    for (const task of pending) task.status = "unresolved";
    const passedCount = run.tasks.filter((t) => t.status === "passed").length;
    const aborted = run.tasks.some((t) => t.status === "aborted");
    run.haltReason = pending.length > 0 ? reason : halt ?? outage;
    if (aborted && passedCount < run.tasks.length) run.status = "aborted";
    else if (halt || outage) run.status = "halted";
    else if (passedCount === run.tasks.length) run.status = "complete";
    else run.status = passedCount > 0 ? "partial" : "failed";
  }
  return report;
}

/** End a run early, leaving unfinished tasks unresolved. */
export function haltRun(
  run: MissionRun,
  status: "halted" | "aborted",
  reason: string,
): void {
  for (const task of run.tasks) {
    if (task.status === "pending") {
      task.status = status === "aborted" ? "aborted" : "unresolved";
    }
  }
  run.status = status;
  run.haltReason = reason;
}
