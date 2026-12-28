/**
 * The supervised team of 20 subagents and the candidate profiles used to hire
 * replacements. The advisor and Dream keeper are not seats on this team.
 */

import type { Modality } from "./modalities";

export const TEAM_SIZE = 20;

export interface Specialty {
  id: string;
  focus: string;
}

export const DEFAULT_SPECIALTIES: readonly Specialty[] = [
  { id: "provenance", focus: "Trace each field to its cited public source" },
  { id: "citations", focus: "Find missing or broken source citations" },
  { id: "coverage-gaps", focus: "Map what the inputs leave uncovered" },
  {
    id: "deal-structure",
    focus: "Describe deal type, close status, and terms",
  },
  { id: "company-identity", focus: "Check company names and duplicates" },
  { id: "dates", focus: "Check announcement, close, and founding dates" },
  { id: "clinical-trials", focus: "Relate inputs to cited clinical trials" },
  { id: "regulatory", focus: "Summarize cited regulatory evidence" },
  { id: "reimbursement", focus: "Summarize cited payer and coding evidence" },
  { id: "visual-reading", focus: "Interpret images, charts, and screenshots" },
  {
    id: "document-extraction",
    focus: "Extract facts from documents and filings",
  },
  { id: "tabular-analysis", focus: "Describe structured records and tables" },
  {
    id: "usability",
    focus: "Assess the clarity and usability of presented material",
  },
  { id: "accessibility", focus: "Assess accessibility of presented material" },
  { id: "consistency", focus: "Find contradictions across inputs" },
  { id: "scope", focus: "Check whether records fit women's health scope" },
  { id: "claim-language", focus: "Flag overstated or causal wording" },
  { id: "missing-data", focus: "List values that are not disclosed" },
  { id: "landscape", focus: "Compare companies and acquirers in the inputs" },
  {
    id: "reviewer-handoff",
    focus: "Prepare what a human reviewer should check",
  },
];

/** Keys into the gateway model routes used by the built-in runtime. */
export type ModelKey =
  | "anthropic"
  | "openai"
  | "openaiFast"
  | "xai"
  | "economy";

export interface AgentProfile {
  id: string;
  model: ModelKey;
  modalities: readonly Modality[];
  temperature: number;
  strategy: string;
}

const ALL: readonly Modality[] = ["text", "data", "image", "document"];
const NO_PDF: readonly Modality[] = ["text", "data", "image"];

export const PROFILES: readonly AgentProfile[] = [
  {
    id: "openai-precise",
    model: "openai",
    modalities: ALL,
    temperature: 0.1,
    strategy: "State only what the inputs show and cite each finding.",
  },
  {
    id: "anthropic-careful",
    model: "anthropic",
    modalities: ALL,
    temperature: 0.1,
    strategy: "Read every input twice in effect: draft, then check each claim.",
  },
  {
    id: "xai-direct",
    model: "xai",
    modalities: NO_PDF,
    temperature: 0.2,
    strategy: "Be direct and specific, and keep each finding to one fact.",
  },
  {
    id: "openai-fast-structured",
    model: "openaiFast",
    modalities: ALL,
    temperature: 0.1,
    strategy: "Work through the inputs in order and report in that order.",
  },
  {
    id: "anthropic-skeptic",
    model: "anthropic",
    modalities: ALL,
    temperature: 0.2,
    strategy:
      "Challenge your first reading and report the alternative as a gap when unsure.",
  },
  {
    id: "economy-cautious",
    model: "economy",
    modalities: ALL,
    temperature: 0,
    strategy:
      "Keep to a few well-supported findings and list the rest as gaps.",
  },
];

export const ORCHESTRATOR_PROFILE: AgentProfile = {
  id: "orchestrator",
  model: "anthropic",
  modalities: ALL,
  temperature: 0.1,
  strategy: "Plan, review, and synthesize the team's work.",
};

export const ADVISOR_PROFILE: AgentProfile = {
  id: "advisor",
  model: "openai",
  modalities: ALL,
  temperature: 0.3,
  strategy: "Counsel the orchestrator independently.",
};

export const DREAM_PROFILE: AgentProfile = {
  id: "dream",
  model: "anthropic",
  modalities: ALL,
  temperature: 0,
  strategy: "Hold the mission intent and detect drift from it.",
};

export interface AgentStats {
  attempts: number;
  passes: number;
  consecutiveFailures: number;
  integrityFailures: number;
  /** Smoothed review score, 0 to 100. */
  score: number;
}

export interface TeamAgent {
  id: string;
  seat: number;
  specialty: Specialty;
  profileId: string;
  generation: number;
  /** Corrections carried from this seat's earlier failures. */
  coaching: string[];
  stats: AgentStats;
}

export interface ProfileRecord {
  attempts: number;
  scoreSum: number;
}

export interface StaffingEvent {
  missionId: string;
  round: number;
  specialty: string;
  firedId: string;
  firedProfileId: string;
  hiredId: string;
  hiredProfileId: string;
  reason: string;
}

export interface RosterState {
  agents: TeamAgent[];
  /** Profiles already tried and released for each specialty. */
  released: Record<string, string[]>;
  profileRecords: Record<string, ProfileRecord>;
  history: StaffingEvent[];
}

export function newStats(): AgentStats {
  return {
    attempts: 0,
    passes: 0,
    consecutiveFailures: 0,
    integrityFailures: 0,
    score: 0,
  };
}

/** Look up a candidate profile. */
export function getProfile(profileId: string): AgentProfile {
  const profile = PROFILES.find((item) => item.id === profileId);
  if (!profile) throw new Error(`Unknown agent profile: ${profileId}`);
  return profile;
}

/** True when a profile accepts every listed modality. */
export function supports(
  profile: AgentProfile,
  modalities: readonly Modality[],
): boolean {
  return modalities.every((modality) => profile.modalities.includes(modality));
}

function agentId(specialty: string, generation: number): string {
  return `${specialty}-g${generation}`;
}

/** Create the full team of 20, rotating through the candidate profiles. */
export function createRoster(
  specialties: readonly Specialty[] = DEFAULT_SPECIALTIES,
): RosterState {
  if (specialties.length !== TEAM_SIZE) {
    throw new Error(`The team needs exactly ${TEAM_SIZE} specialties`);
  }
  const ids = new Set(specialties.map((item) => item.id));
  if (ids.size !== TEAM_SIZE) throw new Error("Specialty ids must be unique");
  return {
    agents: specialties.map((specialty, seat) => ({
      id: agentId(specialty.id, 1),
      seat,
      specialty: { ...specialty },
      profileId: PROFILES[seat % PROFILES.length].id,
      generation: 1,
      coaching: [],
      stats: newStats(),
    })),
    released: {},
    profileRecords: {},
    history: [],
  };
}

/** Record one scored attempt against an agent and its profile. */
export function recordAttempt(
  roster: RosterState,
  agent: TeamAgent,
  result: { passed: boolean; score: number; integrity: boolean },
): void {
  const stats = agent.stats;
  const score = result.passed ? result.score : Math.min(result.score, 40);
  stats.score = stats.attempts === 0 ? score : stats.score * 0.6 + score * 0.4;
  stats.attempts += 1;
  if (result.passed) {
    stats.passes += 1;
    stats.consecutiveFailures = 0;
  } else {
    stats.consecutiveFailures += 1;
    if (!result.integrity) stats.integrityFailures += 1;
  }
  const record = roster.profileRecords[agent.profileId] ??
    { attempts: 0, scoreSum: 0 };
  record.attempts += 1;
  record.scoreSum += score;
  roster.profileRecords[agent.profileId] = record;
}

const PRIOR_SCORE = 70;
const PRIOR_WEIGHT = 2;

/** Expected performance of a profile from its observed record. */
export function profileExpectation(roster: RosterState, profileId: string) {
  const record = roster.profileRecords[profileId] ??
    { attempts: 0, scoreSum: 0 };
  return (record.scoreSum + PRIOR_SCORE * PRIOR_WEIGHT) /
    (record.attempts + PRIOR_WEIGHT);
}

/** Choose the most promising untried profile for a seat, or null. */
export function chooseReplacement(
  roster: RosterState,
  agent: TeamAgent,
  modalities: readonly Modality[],
  advisedProfileId?: string,
): AgentProfile | null {
  const current = getProfile(agent.profileId);
  const released = new Set([
    agent.profileId,
    ...(roster.released[agent.specialty.id] ?? []),
  ]);
  const capable = PROFILES.filter((profile) =>
    profile.id !== agent.profileId && supports(profile, modalities)
  );
  const untried = capable.filter((profile) => !released.has(profile.id));
  // Once every candidate has been tried, reuse the best earlier one only
  // when it has outscored the agent being released.
  const candidates = untried.length > 0
    ? untried
    : capable.filter((profile) =>
      profileExpectation(roster, profile.id) > agent.stats.score
    );
  const rank = (profile: AgentProfile) =>
    profileExpectation(roster, profile.id) +
    (profile.id === advisedProfileId ? 10 : 0) +
    (profile.model === current.model ? 0 : 3);
  return [...candidates].sort((a, b) => rank(b) - rank(a))[0] ?? null;
}

/** Fire one agent and hire a replacement into the same seat. */
export function replaceAgent(
  roster: RosterState,
  agent: TeamAgent,
  profile: AgentProfile,
  context: { missionId: string; round: number; reason: string; lesson: string },
): StaffingEvent {
  const seat = roster.agents.findIndex((item) => item.id === agent.id);
  if (seat < 0) throw new Error(`Agent ${agent.id} is not on the team`);
  const specialty = agent.specialty.id;
  const hired: TeamAgent = {
    id: agentId(specialty, agent.generation + 1),
    seat: agent.seat,
    specialty: agent.specialty,
    profileId: profile.id,
    generation: agent.generation + 1,
    coaching: [...agent.coaching, context.lesson].slice(-3),
    stats: newStats(),
  };
  roster.agents[seat] = hired;
  roster.released[specialty] = [
    ...(roster.released[specialty] ?? []),
    agent.profileId,
  ];
  const event: StaffingEvent = {
    missionId: context.missionId,
    round: context.round,
    specialty,
    firedId: agent.id,
    firedProfileId: agent.profileId,
    hiredId: hired.id,
    hiredProfileId: hired.profileId,
    reason: context.reason,
  };
  roster.history = [...roster.history, event].slice(-200);
  return event;
}
