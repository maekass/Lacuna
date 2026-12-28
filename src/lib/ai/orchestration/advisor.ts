/** How the orchestrator weighs counsel from the independent advisor. */

import { PROFILES, type TeamAgent } from "./roster";
import type { Advice } from "./schemas";

export interface AdviceDecision {
  kind: "guidance" | "fire" | "hire" | "stop";
  subject: string;
  adopted: boolean;
  reason: string;
}

export interface WeighedAdvice {
  guidance: Map<string, string[]>;
  fire: Map<string, string>;
  hire: Map<string, string>;
  stop: boolean;
  decisions: AdviceDecision[];
}

export interface AdviceContext {
  agents: readonly TeamAgent[];
  pendingTaskIds: ReadonlySet<string>;
  failedTaskIds: ReadonlySet<string>;
  round: number;
  progressed: boolean;
}

/**
 * Adopt counsel that the round's evidence supports and record why the rest
 * was declined. The orchestrator remains the one that acts.
 */
export function weighAdvice(
  advice: Advice,
  context: AdviceContext,
): WeighedAdvice {
  const weighed: WeighedAdvice = {
    guidance: new Map(),
    fire: new Map(),
    hire: new Map(),
    stop: false,
    decisions: [],
  };
  const decide = (
    kind: AdviceDecision["kind"],
    subject: string,
    adopted: boolean,
    reason: string,
  ) => {
    weighed.decisions.push({ kind, subject, adopted, reason });
    return adopted;
  };

  for (const item of advice.guidance) {
    const suggestion = item.suggestion.trim();
    const targets = item.taskId === "*"
      ? [...context.pendingTaskIds]
      : context.pendingTaskIds.has(item.taskId)
      ? [item.taskId]
      : [];
    const ok = suggestion.length > 0 && targets.length > 0;
    if (
      decide(
        "guidance",
        item.taskId,
        ok,
        ok ? "Applies to pending work" : "No pending task matches",
      )
    ) {
      for (const id of targets) {
        weighed.guidance.set(id, [
          ...(weighed.guidance.get(id) ?? []),
          suggestion,
        ]);
      }
    }
  }

  for (const item of advice.fire) {
    const agent = context.agents.find((a) => a.id === item.agentId);
    const ok = Boolean(agent && agent.stats.consecutiveFailures > 0);
    if (
      decide(
        "fire",
        item.agentId,
        ok,
        !agent
          ? "Not a member of the supervised team"
          : ok
          ? item.reason
          : "The agent has no current failures",
      ) && agent
    ) weighed.fire.set(agent.id, item.reason);
  }

  for (const item of advice.hire) {
    const seat = context.agents.some((a) => a.specialty.id === item.specialty);
    const profile = PROFILES.some((p) => p.id === item.profileId);
    const ok = seat && profile;
    if (
      decide(
        "hire",
        item.specialty,
        ok,
        ok
          ? `Prefer ${item.profileId} if this seat is refilled`
          : "Unknown specialty or profile",
      )
    ) weighed.hire.set(item.specialty, item.profileId);
  }

  if (advice.stop) {
    weighed.stop = context.round >= 2 && !context.progressed &&
      context.failedTaskIds.size > 0;
    decide(
      "stop",
      "mission",
      weighed.stop,
      weighed.stop
        ? "No task progressed this round"
        : "Stopping needs a later round with no progress",
    );
  }
  return weighed;
}
