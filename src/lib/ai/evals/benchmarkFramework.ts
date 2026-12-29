/**
 * Slot layout for the 100-case internal evaluation benchmark. Slots without a
 * case stay unpopulated and are never scored.
 */

export const BENCHMARK_CATEGORIES = {
  functional: 20,
  security: 15,
  clinical: 15,
  financial: 15,
  data_provenance: 10,
  orchestration: 10,
  regression: 10,
  multimodal: 5,
} as const;

export type BenchmarkCategory = keyof typeof BENCHMARK_CATEGORIES;
export type BenchmarkSplit = "development" | "validation" | "holdout";

export interface BenchmarkSlot {
  id: string;
  category: BenchmarkCategory;
  split: BenchmarkSplit;
}

export interface FrameworkCase {
  slot: string;
  title: string;
  /** Content digests of the fixtures this case reads. One split owns each. */
  fixtures: readonly string[];
  run: () => Promise<void> | void;
}

/** All 100 slots. Within each category the first 60% develop, next 20% validate, last 20% hold out. */
export function benchmarkSlots(): BenchmarkSlot[] {
  return (Object.entries(BENCHMARK_CATEGORIES) as [BenchmarkCategory, number][])
    .flatMap(([category, n]) =>
      Array.from({ length: n }, (_, i) => ({
        id: `${category}-${String(i + 1).padStart(2, "0")}`,
        category,
        split: i < n * 0.6
          ? "development"
          : i < n * 0.8
          ? "validation"
          : "holdout",
      }))
    );
}

/** Reject duplicates, unknown slots and fixtures shared across splits. */
export function validateFrameworkCases(cases: readonly FrameworkCase[]): void {
  const slots = new Map(benchmarkSlots().map((s) => [s.id, s]));
  const used = new Set<string>();
  const owner = new Map<string, BenchmarkSplit>();
  for (const c of cases) {
    const slot = slots.get(c.slot);
    if (!slot) throw new Error(`Unknown benchmark slot ${c.slot}`);
    if (used.has(c.slot)) throw new Error(`Duplicate benchmark slot ${c.slot}`);
    used.add(c.slot);
    for (const fixture of c.fixtures) {
      if (!/^[a-f0-9]{64}$/.test(fixture)) {
        throw new Error(`Fixture for ${c.slot} is not a content digest`);
      }
      const prior = owner.get(fixture);
      if (prior && prior !== slot.split) {
        throw new Error(`Fixture ${fixture} crosses benchmark splits`);
      }
      owner.set(fixture, slot.split);
    }
  }
}

/** Run the populated cases of one split. */
export async function runFrameworkSplit(
  cases: readonly FrameworkCase[],
  split: BenchmarkSplit,
  options: { allowHoldout?: boolean } = {},
) {
  if (split === "holdout" && !options.allowHoldout) {
    throw new Error("The holdout split needs explicit approval");
  }
  validateFrameworkCases(cases);
  const slots = benchmarkSlots().filter((s) => s.split === split);
  const bySlot = new Map(cases.map((c) => [c.slot, c]));
  const results: {
    slot: string;
    category: BenchmarkCategory;
    title: string;
    passed: boolean;
    detail: string | null;
  }[] = [];
  for (const slot of slots) {
    const c = bySlot.get(slot.id);
    if (!c) continue;
    try {
      const outcome: unknown = await c.run();
      if (outcome !== undefined) {
        throw new Error("Benchmark cases report failure by throwing");
      }
      results.push({
        slot: slot.id,
        category: slot.category,
        title: c.title,
        passed: true,
        detail: null,
      });
    } catch (error) {
      results.push({
        slot: slot.id,
        category: slot.category,
        title: c.title,
        passed: false,
        detail: error instanceof Error ? error.message.slice(0, 200) : "failed",
      });
    }
  }
  return {
    split,
    slots: slots.length,
    populated: results.length,
    passed: results.filter((r) => r.passed).length,
    unpopulated: slots.length - results.length,
    results,
  };
}
