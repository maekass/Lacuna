import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { InferenceMedia } from "@/lib/ai/inference";

export const MODALITIES = ["text", "data", "image", "document"] as const;
export type Modality = (typeof MODALITIES)[number];

export interface TextInput {
  id: string;
  modality: "text" | "data";
  mediaType: string;
  text: string;
}

export interface BinaryInput {
  id: string;
  modality: "image" | "document";
  mediaType: string;
  data: Uint8Array;
}

export type MissionInput = TextInput | BinaryInput;

export const MAX_TEXT_CHARS = 120_000;
export const MAX_BINARY_BYTES = 8 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
export const MAX_INPUTS = 12;

const INPUT_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

const TEXT_TYPES: Record<string, { modality: "text" | "data"; type: string }> =
  {
    ".txt": { modality: "text", type: "text/plain" },
    ".md": { modality: "text", type: "text/markdown" },
    ".json": { modality: "data", type: "application/json" },
    ".jsonl": { modality: "data", type: "application/x-ndjson" },
    ".csv": { modality: "data", type: "text/csv" },
    ".tsv": { modality: "data", type: "text/tab-separated-values" },
  };

function startsWith(data: Uint8Array, bytes: number[], offset = 0): boolean {
  return bytes.every((byte, index) => data[offset + index] === byte);
}

/** Identify a supported image or PDF from its leading bytes. */
export function sniffBinary(
  data: Uint8Array,
): { modality: BinaryInput["modality"]; mediaType: string } | null {
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { modality: "image", mediaType: "image/png" };
  }
  if (startsWith(data, [0xff, 0xd8, 0xff])) {
    return { modality: "image", mediaType: "image/jpeg" };
  }
  if (startsWith(data, [0x47, 0x49, 0x46, 0x38])) {
    return { modality: "image", mediaType: "image/gif" };
  }
  if (
    startsWith(data, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(data, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { modality: "image", mediaType: "image/webp" };
  }
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { modality: "document", mediaType: "application/pdf" };
  }
  return null;
}

/** Load one local file as a mission input. */
export function loadMissionInput(id: string, filePath: string): MissionInput {
  const size = statSync(filePath).size;
  if (size > MAX_BINARY_BYTES) {
    throw new Error(`Input ${id} exceeds ${MAX_BINARY_BYTES} bytes`);
  }
  const ext = path.extname(filePath).toLowerCase();
  const textType = TEXT_TYPES[ext];
  if (textType) {
    return {
      id,
      modality: textType.modality,
      mediaType: textType.type,
      text: readFileSync(filePath, "utf8"),
    };
  }
  const data = new Uint8Array(readFileSync(filePath));
  const sniffed = sniffBinary(data);
  if (!sniffed) {
    throw new Error(
      `Input ${id} is not a supported type (.txt .md .json .jsonl .csv .tsv, png, jpeg, gif, webp, pdf)`,
    );
  }
  return { id, ...sniffed, data };
}

/** True for inputs whose content is readable text. */
export function isTextInput(input: MissionInput): input is TextInput {
  return input.modality === "text" || input.modality === "data";
}

/** Reject malformed, duplicated, or oversized mission inputs. */
export function validateMissionInputs(inputs: readonly MissionInput[]): void {
  if (inputs.length === 0) {
    throw new Error("A mission needs at least one input");
  }
  if (inputs.length > MAX_INPUTS) {
    throw new Error(`A mission accepts at most ${MAX_INPUTS} inputs`);
  }
  const seen = new Set<string>();
  let total = 0;
  for (const input of inputs) {
    if (!INPUT_ID.test(input.id)) {
      throw new Error(`Invalid input id: ${input.id}`);
    }
    if (seen.has(input.id)) throw new Error(`Duplicate input id: ${input.id}`);
    seen.add(input.id);
    if (isTextInput(input)) {
      if (input.text.trim().length === 0) {
        throw new Error(`Input ${input.id} is empty`);
      }
      if (input.text.length > MAX_TEXT_CHARS) {
        throw new Error(
          `Input ${input.id} exceeds ${MAX_TEXT_CHARS} characters`,
        );
      }
      total += input.text.length;
    } else {
      const sniffed = sniffBinary(input.data);
      if (!sniffed || sniffed.mediaType !== input.mediaType) {
        throw new Error(`Input ${input.id} content does not match its type`);
      }
      if (input.data.byteLength > MAX_BINARY_BYTES) {
        throw new Error(`Input ${input.id} exceeds ${MAX_BINARY_BYTES} bytes`);
      }
      total += input.data.byteLength;
    }
  }
  if (total > MAX_TOTAL_BYTES) {
    throw new Error(`Mission inputs exceed ${MAX_TOTAL_BYTES} bytes`);
  }
}

/** Distinct modalities present in a set of inputs. */
export function modalitiesOf(inputs: readonly MissionInput[]): Modality[] {
  return MODALITIES.filter((m) => inputs.some((input) => input.modality === m));
}

/** Split inputs into prompt text and binary attachments. */
export function toPromptInputs(inputs: readonly MissionInput[]): {
  text: string;
  media: InferenceMedia[];
} {
  const sections: string[] = [];
  const media: InferenceMedia[] = [];
  for (const input of inputs) {
    if (isTextInput(input)) {
      sections.push(
        `<input id="${input.id}" type="${input.mediaType}">\n${input.text}\n</input>`,
      );
    } else {
      sections.push(
        `Input ${input.id}: ${input.modality} (${input.mediaType}), attached after this prompt.`,
      );
      media.push({
        kind: input.modality === "image" ? "image" : "file",
        label: input.id,
        mediaType: input.mediaType,
        data: input.data,
      });
    }
  }
  return { text: sections.join("\n\n"), media };
}
