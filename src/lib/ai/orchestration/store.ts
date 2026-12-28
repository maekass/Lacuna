/** File persistence for the team record and Dream context between missions. */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { z } from "zod";
import { createDreamContext } from "./dream";
import { createRoster, PROFILES, TEAM_SIZE } from "./roster";
import type { OrchestraMemory } from "./supervisor";

const count = z.number().int().nonnegative();

const memorySchema = z.object({
  version: z.literal(1),
  roster: z.object({
    agents: z.array(z.object({
      id: z.string(),
      seat: count,
      specialty: z.object({ id: z.string(), focus: z.string() }),
      profileId: z.string().refine((id) => PROFILES.some((p) => p.id === id)),
      generation: count,
      coaching: z.array(z.string()),
      stats: z.object({
        attempts: count,
        passes: count,
        consecutiveFailures: count,
        integrityFailures: count,
        score: z.number(),
      }),
    })).length(TEAM_SIZE),
    released: z.record(z.string(), z.array(z.string())),
    profileRecords: z.record(
      z.string(),
      z.object({ attempts: count, scoreSum: z.number() }),
    ),
    history: z.array(z.object({
      missionId: z.string(),
      round: count,
      specialty: z.string(),
      firedId: z.string(),
      firedProfileId: z.string(),
      hiredId: z.string(),
      hiredProfileId: z.string(),
      reason: z.string(),
    })),
  }),
  dream: z.object({
    lessons: z.array(z.object({
      topic: z.string(),
      lesson: z.string(),
      missionId: z.string(),
      confirmations: count,
    })),
    drifts: z.array(z.object({
      missionId: z.string(),
      round: count,
      specialty: z.string(),
      detail: z.string(),
    })),
    missions: z.array(z.object({
      missionId: z.string(),
      objective: z.string(),
      status: z.string(),
    })),
  }),
});

/** A new team and an empty Dream context. */
export function createMemory(): OrchestraMemory {
  return { roster: createRoster(), dream: createDreamContext() };
}

/** Write JSON through a temporary file so a crash cannot truncate it. */
export function writeJson(file: string, value: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  writeFileSync(temp, JSON.stringify(value, null, 2) + "\n");
  renameSync(temp, file);
}

/** Load saved team and Dream state, or start fresh when none exists. */
export function loadMemory(dir: string): OrchestraMemory {
  const file = path.join(dir, "memory.json");
  if (!existsSync(file)) return createMemory();
  const { roster, dream } = memorySchema.parse(
    JSON.parse(readFileSync(file, "utf8")),
  );
  return { roster, dream };
}

/** Save team and Dream state. */
export function saveMemory(dir: string, memory: OrchestraMemory): void {
  writeJson(path.join(dir, "memory.json"), { version: 1, ...memory });
}
