/**
 * Structured contracts for every agent in the orchestration layer.
 * All fields are required so providers with strict JSON schema accept them.
 */

import { z } from "zod";

export const findingSchema = z.object({
  claim: z.string().describe("One statement supported by the cited inputs"),
  inputIds: z.array(z.string()).describe("Ids of the inputs supporting it"),
});

export const workerOutputSchema = z.object({
  summary: z.string().describe("Short answer to the assigned task"),
  findings: z.array(findingSchema),
  gaps: z.array(z.string()).describe(
    "What the inputs do not establish, stated as insufficient data",
  ),
});

export const planSchema = z.object({
  tasks: z.array(z.object({
    specialty: z.string(),
    instruction: z.string(),
    inputIds: z.array(z.string()),
  })),
});

export const reviewSchema = z.object({
  reviews: z.array(z.object({
    taskId: z.string(),
    score: z.number().describe("0 to 100"),
    feedback: z.string().describe("What to correct, or why it passed"),
  })),
});

export const adviceSchema = z.object({
  summary: z.string(),
  risks: z.array(z.string()),
  guidance: z.array(z.object({
    taskId: z.string(),
    suggestion: z.string(),
  })).describe("Corrections for specific tasks; taskId '*' applies to all"),
  fire: z.array(z.object({
    agentId: z.string(),
    reason: z.string(),
  })),
  hire: z.array(z.object({
    specialty: z.string(),
    profileId: z.string(),
    reason: z.string(),
  })),
  stop: z.boolean().describe("True when another round is unlikely to help"),
});

export const dreamBriefSchema = z.object({
  brief: z.string().describe("The mission intent the team must preserve"),
  watchFor: z.array(z.string()).describe("Likely ways this mission drifts"),
});

export const integritySchema = z.object({
  verdicts: z.array(z.object({
    taskId: z.string(),
    aligned: z.boolean(),
    detail: z.string().describe("The violated intent, or what kept it aligned"),
  })),
});

export const consolidationSchema = z.object({
  lessons: z.array(z.object({
    topic: z.string(),
    lesson: z.string(),
  })),
});

export const synthesisSchema = z.object({
  summary: z.string(),
  findings: z.array(findingSchema),
  openQuestions: z.array(z.string()),
});

export type Finding = z.infer<typeof findingSchema>;
export type WorkerOutput = z.infer<typeof workerOutputSchema>;
export type Plan = z.infer<typeof planSchema>;
export type Review = z.infer<typeof reviewSchema>["reviews"][number];
export type Advice = z.infer<typeof adviceSchema>;
export type DreamBrief = z.infer<typeof dreamBriefSchema>;
export type IntegrityVerdict = z.infer<
  typeof integritySchema
>["verdicts"][number];
export type Synthesis = z.infer<typeof synthesisSchema>;
