/** Human-readable mission reports. */

import type { AdviceDecision } from "./advisor";
import type { RosterState } from "./roster";
import type { Synthesis } from "./schemas";
import type { MissionRun, RoundReport } from "./supervisor";

export interface MissionReport {
  /** Candidate work for human review; never written to the verified dataset. */
  provenance: "candidate_unreviewed";
  run: MissionRun;
  initialAdvice: { summary: string; decisions: AdviceDecision[] } | null;
  synthesis: Synthesis | null;
  notices: string[];
  costUsd: number;
  roster: {
    id: string;
    profileId: string;
    attempts: number;
    passes: number;
    score: number;
  }[];
}

/** Snapshot of the current team for a report. */
export function snapshotRoster(roster: RosterState): MissionReport["roster"] {
  return roster.agents.map((agent) => ({
    id: agent.id,
    profileId: agent.profileId,
    attempts: agent.stats.attempts,
    passes: agent.stats.passes,
    score: Math.round(agent.stats.score),
  }));
}

/** One-line summary of a finished round. */
export function summarizeRound(round: RoundReport): string {
  return `Round ${round.round}: ${round.passed.length} passed, ` +
    `${round.failures.length} failed, ${round.retrying.length} retrying, ` +
    `${round.staffing.length} replaced`;
}

/** Render a mission report as Markdown. */
export function renderReport(report: MissionReport): string {
  const { run } = report;
  const lines = [
    `# Mission ${run.missionId}: ${run.status}`,
    "",
    run.charter.objective,
    "",
    "Candidate output for human review. It is not part of the verified dataset.",
  ];
  if (run.haltReason) lines.push("", `Stopped: ${run.haltReason}`);
  lines.push("", `Estimated cost: $${report.costUsd.toFixed(4)}`);

  if (report.synthesis) {
    lines.push("", "## Synthesis", "", report.synthesis.summary, "");
    for (const f of report.synthesis.findings) {
      lines.push(`- ${f.claim} [${f.inputIds.join(", ")}]`);
    }
    if (report.synthesis.openQuestions.length) {
      lines.push(
        "",
        "Open questions:",
        ...report.synthesis.openQuestions.map((q) => `- ${q}`),
      );
    }
  }
  if (report.initialAdvice) {
    lines.push("", "## Advisor", "", report.initialAdvice.summary, "");
    for (const d of report.initialAdvice.decisions) {
      lines.push(
        `- Counsel ${
          d.adopted ? "adopted" : "declined"
        } (${d.kind} ${d.subject}): ${d.reason}`,
      );
    }
  }
  lines.push("", "## Rounds");
  for (const round of run.rounds) {
    lines.push("", `### ${summarizeRound(round)}`, "");
    for (const f of round.failures) {
      lines.push(`- ${f.taskId} (${f.agentId}) ${f.kind}: ${f.detail}`);
    }
    if (round.advice) lines.push(`- Advisor: ${round.advice}`);
    for (const d of round.decisions) {
      lines.push(
        `- Counsel ${
          d.adopted ? "adopted" : "declined"
        } (${d.kind} ${d.subject}): ${d.reason}`,
      );
    }
    for (const note of round.staffingNotes) lines.push(`- ${note}`);
  }
  if (run.staffing.length) {
    lines.push("", "## Staffing", "");
    for (const e of run.staffing) {
      lines.push(
        `- Fired ${e.firedId} (${e.firedProfileId}); hired ${e.hiredId} (${e.hiredProfileId}). ${e.reason}`,
      );
    }
  }
  lines.push("", "## Tasks");
  for (const task of run.tasks) {
    lines.push(
      "",
      `### ${task.id}: ${task.status} after ${task.attempts} attempt(s)`,
      "",
    );
    if (task.output) {
      lines.push(
        `${task.agentId}, score ${task.score}`,
        "",
        task.output.summary,
      );
      for (const f of task.output.findings) {
        lines.push(`- ${f.claim} [${f.inputIds.join(", ")}]`);
      }
      for (const gap of task.output.gaps) lines.push(`- Gap: ${gap}`);
    } else if (task.lastFailure) {
      lines.push(`${task.lastFailure.kind}: ${task.lastFailure.detail}`);
    }
  }
  if (report.notices.length) {
    lines.push("", "## Notices", "", ...report.notices.map((n) => `- ${n}`));
  }
  return lines.join("\n") + "\n";
}
