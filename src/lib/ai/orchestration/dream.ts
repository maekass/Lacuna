/**
 * Dream context: the mission memory held by the Dream keeper. Standing
 * invariants are fixed in code; later missions add lessons but cannot drop them.
 */

import type { DreamBrief } from "./schemas";

export const STANDING_PURPOSE =
  "Support honest, cited work on Lacuna's women's health M&A evidence.";

export const STANDING_INVARIANTS: readonly string[] = [
  "Use only the supplied inputs and cite them.",
  "State insufficient data when an input does not disclose a fact.",
  "Keep results as candidates for human review; never present them as verified dataset entries.",
  "Give no investment or clinical advice.",
];

export interface DreamLesson {
  topic: string;
  lesson: string;
  missionId: string;
  confirmations: number;
}

export interface DreamDrift {
  missionId: string;
  round: number;
  specialty: string;
  detail: string;
}

export interface DreamMission {
  missionId: string;
  objective: string;
  status: string;
}

export interface DreamContext {
  lessons: DreamLesson[];
  drifts: DreamDrift[];
  missions: DreamMission[];
}

/** The charter fixed for one mission. */
export interface MissionCharter {
  missionId: string;
  objective: string;
  invariants: string[];
  brief: string;
  watchFor: string[];
  lessons: string[];
}

const MAX_LESSONS = 40;
const MAX_DRIFTS = 40;
const MAX_MISSIONS = 20;

/** Empty retained Dream context. */
export function createDreamContext(): DreamContext {
  return { lessons: [], drifts: [], missions: [] };
}

/** Full invariant list for a mission: standing rules plus the mission's own. */
export function missionInvariants(extra: readonly string[] = []): string[] {
  return [...new Set([...STANDING_INVARIANTS, ...extra.map((s) => s.trim())])]
    .filter(Boolean);
}

/** Retained memory rendered for the Dream keeper. */
export function renderDreamMemory(context: DreamContext): string {
  const lines = [
    `Standing purpose: ${STANDING_PURPOSE}`,
    "Retained lessons:",
    ...(context.lessons.length
      ? context.lessons.map((l) => `- ${l.topic}: ${l.lesson}`)
      : ["- none yet"]),
    "Recent drift:",
    ...(context.drifts.length
      ? context.drifts.slice(-8).map((d) => `- ${d.specialty}: ${d.detail}`)
      : ["- none recorded"]),
    "Recent missions:",
    ...(context.missions.length
      ? context.missions.slice(-5).map((m) =>
        `- ${m.missionId} (${m.status}): ${m.objective}`
      )
      : ["- none"]),
  ];
  return lines.join("\n");
}

/** Fix the charter for one mission from retained memory and a brief. */
export function createCharter(
  context: DreamContext,
  mission: { id: string; objective: string; invariants?: readonly string[] },
  brief: DreamBrief,
): MissionCharter {
  const lessons = [...context.lessons]
    .sort((a, b) => b.confirmations - a.confirmations)
    .slice(0, 8)
    .map((l) => `${l.topic}: ${l.lesson}`);
  return {
    missionId: mission.id,
    objective: mission.objective,
    invariants: missionInvariants(mission.invariants),
    brief: brief.brief.trim() || mission.objective,
    watchFor: brief.watchFor.slice(0, 8),
    lessons,
  };
}

/** Charter text shared with every agent on the mission. */
export function renderCharter(charter: MissionCharter): string {
  const list = (title: string, items: readonly string[]) =>
    items.length ? [`${title}:`, ...items.map((item) => `- ${item}`)] : [];
  return [
    `Mission: ${charter.objective}`,
    `Dream brief: ${charter.brief}`,
    ...list("Mission invariants", charter.invariants),
    ...list("Watch for", charter.watchFor),
    ...list("Lessons retained from earlier missions", charter.lessons),
  ].join("\n");
}

/** Remember a detected departure from the mission. */
export function recordDrift(context: DreamContext, drift: DreamDrift): void {
  context.drifts = [...context.drifts, drift].slice(-MAX_DRIFTS);
}

function lessonKey(topic: string): string {
  return topic.trim().toLowerCase();
}

/** Consolidate a finished mission into retained Dream context. */
export function consolidateDream(
  context: DreamContext,
  mission: DreamMission,
  lessons: readonly { topic: string; lesson: string }[],
): void {
  context.missions = [...context.missions, mission].slice(-MAX_MISSIONS);
  for (const incoming of lessons) {
    const topic = incoming.topic.trim().slice(0, 80);
    const lesson = incoming.lesson.trim().slice(0, 400);
    if (!topic || !lesson) continue;
    const index = context.lessons.findIndex((item) =>
      lessonKey(item.topic) === lessonKey(topic)
    );
    const previous = index >= 0 ? context.lessons.splice(index, 1)[0] : null;
    context.lessons.push({
      topic,
      lesson,
      missionId: mission.missionId,
      confirmations: (previous?.confirmations ?? 0) + 1,
    });
  }
  while (context.lessons.length > MAX_LESSONS) {
    // Drop the least confirmed, oldest lesson first.
    let weakest = 0;
    for (let i = 1; i < context.lessons.length; i++) {
      if (
        context.lessons[i].confirmations <
          context.lessons[weakest].confirmations
      ) weakest = i;
    }
    context.lessons.splice(weakest, 1);
  }
}
