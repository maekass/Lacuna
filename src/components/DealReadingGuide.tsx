import type { DealReadingGuide as DealReadingGuideModel } from "@/lib/deals/dealReadingGuide";
import {
  DEAL_READING_GUIDE,
  NEXT_DILIGENCE_QUESTION,
} from "@/lib/deals/dealReadingGuide";

interface DealReadingGuideProps {
  /** Per-row guide. Without it, the page shows the shared labels only. */
  guide?: DealReadingGuideModel;
}

const GROUPS = [
  { key: "evidence", title: "Evidence" },
  { key: "interpretation", title: "Interpretation" },
  { key: "unknowns", title: "Unknowns" },
  { key: "diligence", title: "Next diligence questions" },
] as const;

/** What a filing supports, what the catalog interprets, and what is missing. */
export default function DealReadingGuide({ guide }: DealReadingGuideProps) {
  if (!guide) {
    return (
      <section
        aria-label="How to read this record"
        className="mb-8 rounded-xl border border-lacuna-lavender/40 bg-white/80 p-4 sm:p-5"
      >
        <h2 className="text-sm font-semibold text-lacuna-plum">
          How to read this record
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          {DEAL_READING_GUIDE.map((item) => (
            <div key={item.id}>
              <h3 className="text-sm font-medium text-lacuna-plum">
                {item.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-lacuna-blue">
                {item.body}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-lacuna-blue">
          <span className="font-medium text-lacuna-plum">
            Next diligence question.
          </span>{" "}
          {NEXT_DILIGENCE_QUESTION}
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="How to read this record"
      className="mb-10 rounded-xl border border-lacuna-lavender/40 bg-white/80 p-4 sm:p-5"
    >
      <h2 className="text-lg font-semibold text-lacuna-plum">
        How to read this record
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {GROUPS.map((group) => (
          <div key={group.key}>
            <h3 className="text-sm font-semibold text-lacuna-plum">
              {group.title}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm leading-relaxed text-lacuna-blue">
              {guide[group.key].map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
