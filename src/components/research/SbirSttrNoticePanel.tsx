import { CitedSourceFooter } from "@/components/research/CitedSourceFooter";
import HeuristicTierBadge from "@/components/research/HeuristicTierBadge";
import ResearchIntegrityNote from "@/components/research/ResearchIntegrityNote";
import {
  formatAwardCap,
  formatSnapshotDate,
  NICHD_SBIR_PRIORITIES_URL,
  NICHD_TOPIC_EXAMPLES,
  noticeNextReceipt,
  PA_27_100_CYCLES,
  PA_27_100_DUE_TIME,
  PA_27_100_NORMAL_LIMITS,
  PA_27_100_STATUTORY_PERIOD,
  SBA_BUDGET_GUIDELINES,
  SBIR_STTR_CITATIONS,
  SBIR_STTR_ICO_URL,
  SBIR_STTR_NOTICES,
  SBIR_STTR_PAGE_URL,
  SBIR_STTR_SNAPSHOT_AS_OF,
  SBIR_STTR_SPECIFIC_OPPORTUNITIES,
  SBIR_STTR_TIER,
  WOMENS_HEALTH_INSTITUTE_CAPS,
} from "@/lib/research/sbirSttrNotices";

const LABEL =
  "font-label text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-lacuna-plum";

const januaryCycle = PA_27_100_CYCLES[1];
const omnibus = SBIR_STTR_NOTICES.find((notice) =>
  notice.number === "PA-27-100"
);
const omnibusNext = omnibus ? noticeNextReceipt(omnibus) : null;

/**
 * Cited NIH SEED parent-notice calendar. Application limits and receipt
 * dates stay on this research panel.
 */
export default function SbirSttrNoticePanel() {
  const upcoming = SBIR_STTR_NOTICES.map((notice) => ({
    notice,
    nextReceipt: noticeNextReceipt(notice),
  }));

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <HeuristicTierBadge tier={SBIR_STTR_TIER} />
        <span className="text-xs text-lacuna-blue">
          Snapshot {formatSnapshotDate(SBIR_STTR_SNAPSHOT_AS_OF)}
        </span>
      </div>

      <div className="rounded-2xl border border-lacuna-plum/30 bg-[#f7f6f8] px-4 py-3">
        <p className={LABEL}>Next standard receipt</p>
        <p className="mt-1 text-sm leading-relaxed text-lacuna-blue">
          SEED names September 5, January 5, and April 5 for every parent
          announcement on the page. A date that falls on a weekend or federal
          holiday moves to the next business day. On or after the snapshot, the
          next day still open on PA-27-100 is{" "}
          <span className="font-semibold text-lacuna-plum">
            {omnibusNext
              ? formatSnapshotDate(omnibusNext)
              : "no remaining standard receipt"}
          </span>
          . PA-27-100 lists the January 5, 2027 receipt, with scientific review
          in {januaryCycle.scientificMeritReview}, advisory council in{" "}
          {januaryCycle.advisoryCouncilReview}, and an earliest start in{" "}
          {januaryCycle.earliestStart}. Applications on that notice are due by
          {" "}
          {PA_27_100_DUE_TIME}. The announcement accepts no late applications.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs text-lacuna-blue">
          <caption className="mb-2 text-left text-sm font-semibold text-lacuna-plum">
            Open parent announcements
          </caption>
          <thead>
            <tr className="border-b border-lacuna-lavender/30 text-lacuna-plum">
              <th scope="col" className="py-1.5 pr-3 font-medium">Notice</th>
              <th scope="col" className="py-1.5 pr-3 font-medium">Track</th>
              <th scope="col" className="py-1.5 pr-3 font-medium">Posted</th>
              <th scope="col" className="py-1.5 pr-3 font-medium">
                Next standard receipt
              </th>
              <th scope="col" className="py-1.5 pr-3 font-medium">
                Last response
              </th>
              <th scope="col" className="py-1.5 font-medium">Trials</th>
            </tr>
          </thead>
          <tbody>
            {upcoming.map(({ notice, nextReceipt }) => (
              <tr
                key={notice.number}
                className="border-b border-lacuna-lavender/15 align-top last:border-0"
              >
                <th scope="row" className="py-2 pr-3 font-medium">
                  <a
                    href={notice.listingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-lacuna-plum underline underline-offset-2"
                  >
                    {notice.number}
                  </a>
                  <span className="mt-0.5 block font-normal text-lacuna-blue">
                    {notice.activityCodes}
                    {notice.costSharingOnSynopsis
                      ? " · synopsis flags cost sharing"
                      : ""}
                  </span>
                </th>
                <td className="py-2 pr-3">{notice.track}</td>
                <td className="py-2 pr-3">
                  {formatSnapshotDate(notice.postedOn)}
                </td>
                <td className="py-2 pr-3">
                  {nextReceipt ? formatSnapshotDate(nextReceipt) : "—"}
                </td>
                <td className="py-2 pr-3">
                  {formatSnapshotDate(notice.lastResponseOn)}
                </td>
                <td className="py-2">{notice.clinicalTrials}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs leading-relaxed text-lacuna-blue">
        The specific-opportunity block on the same page reads “
        {SBIR_STTR_SPECIFIC_OPPORTUNITIES.pageText}”
        ({SBIR_STTR_SPECIFIC_OPPORTUNITIES.count}{" "}
        notices). Topic-focused women’s-health work uses a parent announcement
        and names an institute.{" "}
        <a
          href={SBIR_STTR_PAGE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-lacuna-plum underline underline-offset-2"
        >
          SEED funding opportunities
        </a>
        {" · "}
        <a
          href={SBIR_STTR_ICO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-lacuna-plum underline underline-offset-2"
        >
          ICO funding considerations
        </a>
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs text-lacuna-blue">
          <caption className="mb-2 text-left text-sm font-semibold text-lacuna-plum">
            PA-27-100 normal total-cost limits for institutes that cover Lacuna
            areas
          </caption>
          <thead>
            <tr className="border-b border-lacuna-lavender/30 text-lacuna-plum">
              <th scope="col" className="py-1.5 pr-3 font-medium">
                Institute
              </th>
              <th scope="col" className="py-1.5 pr-3 font-medium">
                Lacuna coverage
              </th>
              <th scope="col" className="py-1.5 pr-3 font-medium">Phase I</th>
              <th scope="col" className="py-1.5 font-medium">Phase II</th>
            </tr>
          </thead>
          <tbody>
            {WOMENS_HEALTH_INSTITUTE_CAPS.map((row) => (
              <tr
                key={row.abbreviation}
                className="border-b border-lacuna-lavender/15 last:border-0"
              >
                <th scope="row" className="py-2 pr-3 font-medium">
                  {row.abbreviation}
                </th>
                <td className="py-2 pr-3">{row.lacunaCoverage}</td>
                <td className="py-2 pr-3">{formatAwardCap(row.phaseI)}</td>
                <td className="py-2">{formatAwardCap(row.phaseII)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs leading-relaxed text-lacuna-blue">
        {PA_27_100_NORMAL_LIMITS}{" "}
        <a
          href={SBIR_STTR_ICO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-lacuna-plum underline underline-offset-2"
        >
          ICO funding considerations
        </a>{" "}
        page. “SBA guideline” is the cell text on that notice. The SEED basics
        page defines the guideline as{" "}
        {formatAwardCap({ kind: "usd", usd: SBA_BUDGET_GUIDELINES.phaseIUsd })}
        {" "}
        for Phase I and{" "}
        {formatAwardCap({ kind: "usd", usd: SBA_BUDGET_GUIDELINES.phaseIIUsd })}
        {" "}
        for Phase II, and limits the Commercialization Readiness Pilot to{" "}
        {formatAwardCap({ kind: "usd", usd: SBA_BUDGET_GUIDELINES.crpUsd })}.
        SEED describes Phase I timelines of{" "}
        {SBA_BUDGET_GUIDELINES.phaseITimeline} and Phase II timelines of{" "}
        {SBA_BUDGET_GUIDELINES.phaseIITimeline}. PA-27-100 says award periods
        {" "}
        {PA_27_100_STATUTORY_PERIOD.phaseI} for Phase I and{" "}
        {PA_27_100_STATUTORY_PERIOD.phaseII}{" "}
        for Phase II. NIH sets aside more than {formatAwardCap({
          kind: "usd",
          usd: SBA_BUDGET_GUIDELINES.setAsideMoreThanUsd,
        })}{" "}
        for the programs ({SBA_BUDGET_GUIDELINES.sbirShareOfRAndDPercent}% SBIR,
        {" "}
        {SBA_BUDGET_GUIDELINES.sttrShareOfRAndDPercent}% STTR).
      </p>

      <details className="rounded-lg border border-lacuna-lavender/40 bg-lacuna-lavender/10 px-3 py-2">
        <summary className="cursor-pointer text-xs font-medium text-lacuna-plum">
          NICHD topic examples
        </summary>
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-lacuna-blue">
          {NICHD_TOPIC_EXAMPLES.map((topic) => <li key={topic}>{topic}</li>)}
        </ul>
        <p className="mt-2 text-xs text-lacuna-blue">
          <a
            href={NICHD_SBIR_PRIORITIES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-lacuna-plum underline underline-offset-2"
          >
            NICHD considerations and priorities
          </a>
          . Examples from that page, not a complete topic list.
        </p>
      </details>

      <ResearchIntegrityNote />
      <CitedSourceFooter sources={SBIR_STTR_CITATIONS} />
    </div>
  );
}
