/**
 * Curated assay-readiness notes for a handful of verified targets.
 *
 * This module does not read or write `dataset.verified.json`. Deal economics,
 * comps, and dual-source badges must not import it.
 */

export type AssayStage =
  | "Discovery / Biochemical"
  | "Cell-Based / Functional"
  | "Analytically Validated (LDT/CLIA)"
  | "Clinically Validated (IVD/FDA)";

/** Catalog order for filter controls. A stage appears only when a record uses it. */
const ASSAY_STAGE_ORDER: readonly AssayStage[] = [
  "Discovery / Biochemical",
  "Cell-Based / Functional",
  "Analytically Validated (LDT/CLIA)",
  "Clinically Validated (IVD/FDA)",
];

export interface AssayRecord {
  companySlugOrName: string;
  stage: AssayStage;
  format: string;
  observedEvidence: string;
  sourceLabel: string;
  interpretation: string;
  uncertaintyFlags: string[];
}

/** Shown when a company has no curated assay record. */
export const ASSAY_RECORD_MISSING =
  "Explicit uncertainty: Assay validation record not yet documented in public dataset.";

const BIOTHERANOSTICS: AssayRecord = {
  companySlugOrName: "Biotheranostics",
  stage: "Clinically Validated (IVD/FDA)",
  format: "RT-PCR Gene Expression (Breast Cancer Index)",
  observedEvidence:
    "Biotheranostics' Breast Cancer Index requisition describes a PCR gene-expression test on formalin-fixed, paraffin-embedded tumor tissue. It uses two signatures: the five-gene Molecular Grade Index and the HOXB13/IL17BR ratio. The same labeling states that Biotheranostics developed the test and determined its performance characteristics, that the U.S. FDA has not cleared or approved it, and that Biotheranostics performs it as high-complexity testing under CLIA. Hologic's Form 10-Q for the quarter ended March 27, 2021 describes the acquired business as molecular tests for breast and metastatic cancers, with laboratory testing at Biotheranostics' facility.",
  sourceLabel:
    "Breast Cancer Index requisition (Biotheranostics / Hologic); Hologic Form 10-Q, quarter ended March 27, 2021; Mamounas et al., Clinical Cancer Research (2024), NSABP B-42",
  interpretation:
    "Public labeling describes a gene-expression test ordered for specified early-stage, hormone-receptor-positive invasive breast cancers, including a manufacturer statement about distant-recurrence estimates and extended endocrine therapy. Hologic's filing describes a cancer-diagnostics laboratory business. Those sentences report what the sources say. A clinical paper still has to be read on its own endpoints before anyone treats the intended-use language as confirmed benefit.",
  uncertaintyFlags: [
    "The manufacturer's requisition states this test has not been cleared or approved by the U.S. FDA. The stage badge is this module's clinical-use bucket for a test in routine laboratory use.",
    "In the published NSABP B-42 analysis, Breast Cancer Index groups did not significantly differ in extended-letrozole benefit for the primary recurrence-free-interval endpoint. A time-dependent secondary distant-recurrence analysis found benefit in the BCI-high group after four years.",
    "The Hologic purchase-price disclosure covers the acquired business. It does not isolate Breast Cancer Index revenue or patient access.",
  ],
};

const BIOREFERENCE: AssayRecord = {
  companySlugOrName: "BioReference Health",
  stage: "Analytically Validated (LDT/CLIA)",
  format: "Immunoassay & Clinical Pathology (4Kscore / Women's Health)",
  observedEvidence:
    "OPKO's March 31, 2014 release announced the 4Kscore as a CLIA laboratory-developed test measuring four kallikrein immunoassays (total PSA, free PSA, intact PSA, and hK2), at that time performed at OPKO Lab. FDA PMA P190022 later approved the 4Kscore as an in vitro serum or plasma test performed at a single site, BioReference Laboratories. The approval notice date on the summary of safety and effectiveness data is December 7, 2021. OPKO's March 28, 2024 and October 15, 2026 Form 8-K filings, and the matching Labcorp releases, describe asset purchases of BioReference clinical diagnostics, reproductive and women's health testing, and, in the 2026 agreement, the 4Kscore among the assets. Those filings name the businesses sold. They do not include an assay-by-assay validation report for the women's-health menu.",
  sourceLabel:
    "OPKO 4Kscore launch release (March 31, 2014); FDA PMA P190022 summary of safety and effectiveness data; OPKO Form 8-K (March 28, 2024 and October 15, 2026) and Labcorp asset-purchase releases",
  interpretation:
    "The laboratory record documents a CLIA clinical-testing business and, for the 4Kscore specifically, a later single-site FDA PMA built from four immunoassays. The women's-health language in the asset-purchase releases names a line of business. It leaves the menu, the analytical file, and any price allocation by assay unstated.",
  uncertaintyFlags: [
    "PMA P190022 authorizes the 4Kscore at BioReference. It does not authorize every women's-health assay in the purchased business. The stage badge describes the broader CLIA laboratory pathway.",
    "The 2024 asset sale excluded oncology, urology, and New York and New Jersey operations. The verified dataset records the 2026 agreement, which names the 4Kscore, without a close date.",
    "Deal filings do not publish analytical-validation reports, reference ranges, or menu composition for the women's-health line.",
  ],
};

const CELMATIX: AssayRecord = {
  companySlugOrName: "Celmatix",
  stage: "Cell-Based / Functional",
  format: "Ovarian Aging & Granulosa Cell Functional Screens",
  observedEvidence:
    "Celmatix's May 16, 2022 release describes a lead AMHR2 agonist with activity in preclinical assays, including traditional ovarian follicular assays, and pharmacokinetic results in animal studies. The release discusses AMH as a regulator of ovarian function. U.S. patent application 20220389069, assigned to Celmatix, describes modified AMH proteins aimed at follicle recruitment and ovarian senescence, states that granulosa cells of small growing follicles produce AMH, and describes in vitro potency readouts on cells that express AMHR2. Gedeon Richter's March 3, 2026 release describes acquisition of early-stage AMH agonist and antagonist antibodies, an oral FSH receptor agonist, and a JNK inhibitor, with development led from Richter's Belgian hub and milestone payments as programs advance into the clinic.",
  sourceLabel:
    "Celmatix Business Wire (May 16, 2022); U.S. patent application 20220389069; Gedeon Richter release (March 3, 2026)",
  interpretation:
    "The documents describe functional laboratory assays used inside a preclinical drug program: ovarian follicular assays and cell readouts for an AMH-pathway candidate. Richter's release still places the antibodies at an early stage, ahead of clinical development. That places the public record at cell-based functional screening.",
  uncertaintyFlags: [
    "No CLIA, FDA, or clinical-performance file for an ovarian-aging diagnostic is cited in these sources.",
    "Company releases describe assay activity qualitatively. They do not publish a measured effect size for a granulosa-cell screen in this record.",
    "The Richter agreement states an upfront payment and development milestones. This note does not infer a price or a trial start date.",
  ],
};

const GYNESONICS: AssayRecord = {
  companySlugOrName: "Gynesonics",
  stage: "Clinically Validated (IVD/FDA)",
  format: "Intrauterine Ultrasound-Guided RF System (Device/Diagnostic Hybrid)",
  observedEvidence:
    "FDA 510(k) K173703, dated August 15, 2018, cleared the Sonata Sonography-Guided Transcervical Fibroid Ablation System for diagnostic intrauterine imaging and transcervical treatment of symptomatic uterine fibroids, including those associated with heavy menstrual bleeding. The clearance file describes an integrated handpiece that combines an intrauterine ultrasound probe with radiofrequency ablation. A later 510(k), K250705, dated April 2, 2025, cleared Sonata Transcervical Fibroid Ablation System 2.2 as a Class II device under 21 CFR 884.4160 (product codes KNF, ITX, and IYO). The 2025 file describes a materials, labeling, and cable-length change for the dispersive electrode.",
  sourceLabel:
    "FDA 510(k) K173703 (August 15, 2018); FDA 510(k) K250705 (April 2, 2025)",
  interpretation:
    "The clearance record documents an FDA-cleared device that pairs intrauterine ultrasound guidance with transcervical radiofrequency ablation for stated fibroid indications. The indications include diagnostic intrauterine imaging. The file is a device clearance, and the 2025 submission describes a component change rather than a new efficacy endpoint.",
  uncertaintyFlags: [
    "K173703 and K250705 are Class II 510(k) clearances. They are not a premarket approval for a standalone laboratory assay.",
    "The 2025 clearance describes electrode materials, labeling artwork, and cable length. It does not restate new clinical-outcome results.",
    "The Hologic acquisition record in the verified dataset does not restate these indications or connect the purchase price to a measured procedure volume.",
  ],
};

/** Slug-keyed catalog. Matching is case-insensitive via {@link getAssayRecord}. */
export const ASSAY_RECORDS: Readonly<Record<string, AssayRecord>> = {
  biotheranostics: BIOTHERANOSTICS,
  "bioreference-health": BIOREFERENCE,
  celmatix: CELMATIX,
  gynesonics: GYNESONICS,
};

/** Exact aliases that are not the canonical name or slug. */
const EXTRA_EXACT_SLUGS: Readonly<Record<string, string>> = {
  bioreference: "bioreference-health",
  "bio-reference": "bioreference-health",
  c24: "biotheranostics",
  c26: "gynesonics",
  c35: "celmatix",
  c151: "bioreference-health",
  c152: "bioreference-health",
};

interface PrefixEntry {
  prefix: string;
  record: AssayRecord;
}

function normalizeName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replaceAll("&", " and ")
    .replaceAll(/[^a-z0-9]+/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
}

function toSlug(value: string): string {
  return normalizeName(value).replaceAll(" ", "-");
}

const EXACT_KEYS = new Map<string, AssayRecord>();
const NAME_PREFIXES: PrefixEntry[] = [];
const SLUG_PREFIXES: PrefixEntry[] = [];

for (const [slug, record] of Object.entries(ASSAY_RECORDS)) {
  EXACT_KEYS.set(slug, record);
  EXACT_KEYS.set(normalizeName(record.companySlugOrName), record);
  EXACT_KEYS.set(toSlug(record.companySlugOrName), record);
  NAME_PREFIXES.push({
    prefix: normalizeName(record.companySlugOrName),
    record,
  });
  SLUG_PREFIXES.push({ prefix: slug, record });
}

for (const [alias, slug] of Object.entries(EXTRA_EXACT_SLUGS)) {
  const record = ASSAY_RECORDS[slug];
  if (!record) continue;
  EXACT_KEYS.set(normalizeName(alias), record);
  EXACT_KEYS.set(toSlug(alias), record);
}

function longerPrefix(
  current: PrefixEntry | null,
  next: PrefixEntry,
): PrefixEntry {
  if (!current || next.prefix.length > current.prefix.length) return next;
  return current;
}

/**
 * Resolve a curated assay record by company name, slug, catalog id, or a
 * longer catalog name that starts with the canonical name.
 * Missing and blank identifiers return null. This function does not throw.
 */
export function getAssayRecord(companyIdentifier: string): AssayRecord | null {
  if (typeof companyIdentifier !== "string") return null;
  const name = normalizeName(companyIdentifier);
  if (!name) return null;
  const slug = toSlug(companyIdentifier);

  const exact = EXACT_KEYS.get(name) ?? EXACT_KEYS.get(slug);
  if (exact) return exact;

  let best: PrefixEntry | null = null;
  for (const entry of NAME_PREFIXES) {
    if (name.startsWith(`${entry.prefix} `)) {
      best = longerPrefix(best, entry);
    }
  }
  for (const entry of SLUG_PREFIXES) {
    if (slug.startsWith(`${entry.prefix}-`)) {
      best = longerPrefix(best, entry);
    }
  }
  return best?.record ?? null;
}

/**
 * Stages present on at least one curated record, in catalog order.
 * Empty catalogs return an empty list. Discovery stays hidden until a record uses it.
 */
export function assayStagesInUse(): AssayStage[] {
  const present = new Set(
    Object.values(ASSAY_RECORDS).map((record) => record.stage),
  );
  return ASSAY_STAGE_ORDER.filter((stage) => present.has(stage));
}

/**
 * Keep deals whose target resolves to `stage`. `"all"` returns a copy of every row.
 * Targets with no curated record drop out of a stage filter.
 */
export function filterDealsByAssayStage<T extends { targetName: string }>(
  deals: readonly T[],
  stage: AssayStage | "all",
): T[] {
  if (stage === "all") return [...deals];
  return deals.filter((deal) =>
    getAssayRecord(deal.targetName)?.stage === stage
  );
}

export interface AssayDossierLink {
  dealId: string;
  targetName: string;
}

export interface AssayCoverageGroup {
  record: AssayRecord;
  dossiers: AssayDossierLink[];
}

/**
 * Group verified deals whose target name resolves to a curated assay record.
 * Deals with no record are omitted. Order is company name, then deal id.
 */
export function groupAssayDossiers(
  deals: readonly { id: string; targetName: string }[],
): AssayCoverageGroup[] {
  const groups = new Map<string, AssayCoverageGroup>();
  for (const deal of deals) {
    if (!deal || typeof deal.targetName !== "string") continue;
    const record = getAssayRecord(deal.targetName);
    if (!record || typeof deal.id !== "string" || deal.id.length === 0) {
      continue;
    }
    const key = record.companySlugOrName;
    const link: AssayDossierLink = {
      dealId: deal.id,
      targetName: deal.targetName,
    };
    const existing = groups.get(key);
    if (existing) {
      existing.dossiers.push(link);
    } else {
      groups.set(key, { record, dossiers: [link] });
    }
  }

  const list = [...groups.values()];
  for (const group of list) {
    group.dossiers.sort((a, b) =>
      a.dealId.localeCompare(b.dealId, "en", { numeric: true })
    );
  }
  list.sort((a, b) =>
    a.record.companySlugOrName.localeCompare(
      b.record.companySlugOrName,
      "en",
    )
  );
  return list;
}
