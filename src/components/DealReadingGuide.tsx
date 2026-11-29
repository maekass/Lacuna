import {
  DEAL_READING_GUIDE,
  NEXT_DILIGENCE_QUESTION,
} from "@/lib/deals/dealReadingGuide";

/** Text labels for evidence, interpretation, and unknowns on a deal record. */
export default function DealReadingGuide() {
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
