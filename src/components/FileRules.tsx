import ExternalLink from "@/components/ui/ExternalLink";

const BOUNDARIES_DOC =
  "https://github.com/maekass/Lacuna/blob/main/docs/DATA_BOUNDARIES.md";

export interface FileRule {
  id: string;
  label: string;
  text: string;
}

/** Public rules for what may enter the verified file. */
export const FILE_RULES: readonly FileRule[] = [
  {
    id: "review",
    label: "Review",
    text:
      "A press release or an 8-K waits in review. It joins the verified file only after a person promotes it with two public sources. A model can suggest a field. It cannot write the buyer sentence, and a paper cannot become a deal.",
  },
  {
    id: "enrichment",
    label: "Enrichment",
    text:
      "Trials, FDA records, and CMS searches stay off a dossier until a reviewer keys that company to a public trial or billing code. Form D funding stays on its own tab.",
  },
  {
    id: "counts",
    label: "Counts",
    text:
      "Deal counts, the network, and disclosed value are read from one verified file. Medicine and consumer health stay in separate workspaces. A missing price stays on the page as insufficient disclosed data.",
  },
  {
    id: "build",
    label: "Build",
    text:
      "The build checks citations. It fails if a displayed figure loses its provenance entry, or if record-quality scores drop.",
  },
  {
    id: "scores",
    label: "Scores",
    text:
      "Similarity and health-equity marks stay labeled descriptive. They do not change a price, a comparable set, or a deal total.",
  },
];

/** How a verified row is allowed to exist. */
export default function FileRules() {
  return (
    <section id="file-rules" className="mb-16 scroll-mt-20 sm:scroll-mt-28">
      <h2 className="mb-1 text-2xl text-lacuna-plum">
        How a row gets into the file
      </h2>
      <p className="mb-4 max-w-2xl text-sm leading-relaxed text-lacuna-blue">
        Five rules. A reviewer can see which sentence is a citation, which
        number was withheld, and which path is not allowed to write the catalog.
      </p>
      <ul className="grid gap-px overflow-hidden rounded-xl border border-border bg-border">
        {FILE_RULES.map((rule) => (
          <li key={rule.id} className="bg-background px-4 py-3 sm:px-5">
            <p className="lacuna-kicker text-lacuna-plum">{rule.label}</p>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-lacuna-blue">
              {rule.text}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-lacuna-blue/80">
        The full boundary list is in{" "}
        <ExternalLink
          href={BOUNDARIES_DOC}
          className="underline underline-offset-2"
        >
          DATA_BOUNDARIES.md
        </ExternalLink>
        .
      </p>
    </section>
  );
}
