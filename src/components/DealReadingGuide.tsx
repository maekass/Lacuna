import type { DealReadingGuide as DealReadingGuideModel } from "@/lib/deals/dealReadingGuide";

interface DealReadingGuideProps {
  guide: DealReadingGuideModel;
}

const GROUPS = [
  { key: "evidence", title: "Evidence" },
  { key: "interpretation", title: "Interpretation" },
  { key: "unknowns", title: "Unknowns" },
  { key: "diligence", title: "Next diligence questions" },
] as const;

/** What a filing supports, what the catalog interprets, and what is missing. */
export default function DealReadingGuide({ guide }: DealReadingGuideProps) {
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
