import {
  BIOTHERANOSTICS_CLAIMS,
  biotheranosticsSource,
} from "@/lib/research/biotheranosticsDossier";
import {
  BIOTHERANOSTICS_COMPLETED_ON,
  biotheranosticsClaimTimings,
  DOSSIER_SECTION_TITLES,
  dossierClaimContextLabel,
  type DossierEvidenceContext,
} from "@/lib/research/biotheranosticsTemporal";

const linkClass =
  "text-lacuna-plum underline decoration-lacuna-lavender underline-offset-4 hover:decoration-lacuna-plum focus-visible:outline-2 focus-visible:outline-offset-4";

const SECTION_ORDER: readonly DossierEvidenceContext[] = [
  "available_by_completion",
  "later_current_context",
  "publication_date_unknown",
];

const SECTION_NOTES: Record<DossierEvidenceContext, string> = {
  available_by_completion:
    `The source publication date is on or before completion (${BIOTHERANOSTICS_COMPLETED_ON}). A filing after the announcement is not evidence of what was public that morning.`,
  later_current_context:
    `These sources were published after completion (${BIOTHERANOSTICS_COMPLETED_ON}). They stay visible as current context. They were not public at the acquisition.`,
  publication_date_unknown:
    "An unknown publication date is not historical evidence. This description is current context only.",
};

/** Claim ledger split by whether the source was public at completion. */
export default function BiotheranosticsClaimSections() {
  const timings = biotheranosticsClaimTimings();
  return (
    <div className="space-y-8">
      {SECTION_ORDER.map((context) => {
        const claims = BIOTHERANOSTICS_CLAIMS.filter((claim) =>
          timings.find((timing) => timing.claimId === claim.id)?.context ===
            context
        );
        if (claims.length === 0) return null;
        return (
          <div key={context} className="space-y-5">
            <h3 className="text-lg font-semibold text-lacuna-plum">
              {DOSSIER_SECTION_TITLES[context]}
            </h3>
            <p className="text-sm leading-relaxed">{SECTION_NOTES[context]}</p>
            {claims.map((claim) => {
              const source = biotheranosticsSource(claim.sourceId);
              const timing = timings.find((item) => item.claimId === claim.id);
              return (
                <section
                  key={claim.id}
                  id={claim.id}
                  aria-labelledby={`${claim.id}-title`}
                  className="scroll-mt-24 rounded-xl border border-lacuna-lavender/50 bg-white p-5 sm:p-6"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide">
                    {claim.kind}
                  </p>
                  <h4
                    id={`${claim.id}-title`}
                    className="mt-2 text-lg font-semibold text-lacuna-plum"
                  >
                    {claim.title}
                  </h4>
                  <p className="mt-3 leading-relaxed">{claim.statement}</p>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div>
                      <dt className="font-semibold">Date / period</dt>
                      <dd>{claim.asOf}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Source availability</dt>
                      <dd>
                        {timing ? dossierClaimContextLabel(timing) : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Basis</dt>
                      <dd>{claim.basis}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Uncertainty</dt>
                      <dd>{claim.uncertainty}</dd>
                    </div>
                  </dl>
                  <div className="mt-5 border-t border-lacuna-lavender/40 pt-4 text-sm">
                    <a className={linkClass} href={source.url}>
                      {source.title}
                    </a>
                    <p className="mt-2">
                      <span className="font-semibold">Find it:</span>{" "}
                      {claim.locator}
                    </p>
                    <p className="mt-2 text-xs">
                      Published / filed: {source.publishedAt ?? "not stated"}
                      {" · "}
                      Accessed: {source.accessedAt}
                      {" · "}
                      <a className={linkClass} href={`#source-${source.id}`}>
                        Source relationship
                      </a>
                    </p>
                  </div>
                </section>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
