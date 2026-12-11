import { readFileSync } from "node:fs";
import { cosineSimilarity, hashingEmbed } from "@/lib/ai/evals/similarity";
import type { EvidencePassage } from "./contracts";
import { passageEmbeddingText } from "./embedRank";

export const FAISS_FLAT_SCHEMA = "lacuna-faiss-flat-ip-v1" as const;

export interface FlatIpRecord {
  schema: typeof FAISS_FLAT_SCHEMA;
  dims: number;
  ids: string[];
  vectors: number[][];
}

/**
 * Exact inner-product index on L2-normalized vectors.
 * Same neighbor order as faiss.IndexFlatIP for these vectors.
 */
export class FlatIpIndex {
  readonly ids: string[];
  readonly vectors: number[][];

  constructor(ids: string[], vectors: number[][]) {
    if (ids.length !== vectors.length) {
      throw new Error("FAISS flat index ids and vectors differ in length");
    }
    this.ids = ids;
    this.vectors = vectors.map((vector) => normalize(vector));
  }

  search(
    query: number[],
    k: number,
    allowedIds?: ReadonlySet<string>,
  ): { id: string; score: number }[] {
    if (k < 1 || this.ids.length === 0) return [];
    const queryVector = normalize(query);
    return this.ids
      .map((id, index) => ({
        id,
        score: cosineSimilarity(queryVector, this.vectors[index] ?? []),
      }))
      .filter((item) => !allowedIds || allowedIds.has(item.id))
      .filter((item) => item.score > 0)
      .sort((left, right) => {
        if (right.score !== left.score) return right.score - left.score;
        return left.id.localeCompare(right.id);
      })
      .slice(0, k);
  }
}

export function indexAdmissiblePassages(
  passages: readonly EvidencePassage[],
  embed: (text: string) => number[] = hashingEmbed,
): FlatIpIndex {
  return new FlatIpIndex(
    passages.map((passage) => passage.passageId),
    passages.map((passage) => embed(passageEmbeddingText(passage))),
  );
}

export function parseFlatIpIndex(raw: string): FlatIpIndex {
  const parsed: unknown = JSON.parse(raw);
  if (!isFlatIpRecord(parsed)) {
    throw new Error("FAISS flat index schema is not lacuna-faiss-flat-ip-v1");
  }
  if (parsed.vectors.some((vector) => vector.length !== parsed.dims)) {
    throw new Error("FAISS flat index vector width does not match dims");
  }
  return new FlatIpIndex(parsed.ids, parsed.vectors);
}

export function readFlatIpIndex(path: string): FlatIpIndex {
  return parseFlatIpIndex(readFileSync(path, "utf8"));
}

function normalize(vector: number[]): number[] {
  let norm = 0;
  for (const value of vector) norm += value * value;
  if (norm === 0) return vector.map(() => 0);
  const scale = Math.sqrt(norm);
  return vector.map((value) => value / scale);
}

function isFlatIpRecord(value: unknown): value is FlatIpRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<FlatIpRecord>;
  return record.schema === FAISS_FLAT_SCHEMA &&
    typeof record.dims === "number" &&
    Array.isArray(record.ids) &&
    Array.isArray(record.vectors);
}
