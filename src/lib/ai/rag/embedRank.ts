import { cosineSimilarity, hashingEmbed } from "@/lib/ai/evals/similarity";
import type { EvidencePassage } from "./contracts";

/** Text the embedding ranker is allowed to see. Identifiers stay out. */
export function passageEmbeddingText(passage: EvidencePassage): string {
  return [
    passage.title,
    passage.text ?? "",
    passage.record?.code ?? "",
    passage.record?.metric ?? "",
  ].join(" ");
}

export function rankByEmbedding(
  passages: readonly EvidencePassage[],
  query: string,
  topK: number,
  embed: (text: string) => number[] = hashingEmbed,
): EvidencePassage[] {
  const trimmed = query.trim();
  if (!trimmed || topK < 1) return [];
  const queryVector = embed(trimmed);
  return passages
    .map((passage) => ({
      passage,
      score: cosineSimilarity(
        queryVector,
        embed(passageEmbeddingText(passage)),
      ),
    }))
    .filter((item) => item.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      return left.passage.passageId.localeCompare(right.passage.passageId);
    })
    .slice(0, topK)
    .map((item) => item.passage);
}
