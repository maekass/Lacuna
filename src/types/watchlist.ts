export type WatchlistStage =
  | "Pre-Spinout / Academic Lab"
  | "Incorporated · Grant-Backed ($0 VC)"
  | "Pre-Seed / Angel-Backed";

export type WatchlistIndication =
  | "Endometrial Cancer"
  | "Ovarian Cancer"
  | "Cervical Cancer"
  | "Breast Cancer"
  | "Urologic Oncology"
  | "Endometriosis"
  | "Maternal-Fetal"
  | "Menopause & Endocrine"
  | "Autoimmune & Metabolic"
  | "Multi-System Exposome & Aging";

export type IntendedUseCategory =
  | "Symptomatic Triage (Rule-Out)"
  | "High-Risk Genetic Surveillance"
  | "Adjunctive Point-of-Care Triage"
  | "Asymptomatic Screening";

export type RegulatoryPathway =
  | "CLIA LDT First → FDA De Novo / PMA"
  | "FDA 510(k) / De Novo + CLIA Waiver (POC Device)"
  | "FDA 510(k) / De Novo (Imaging / Hardware)"
  | "FDA PMA / De Novo (Class II/III Diagnostic)"
  | "RUO / Pharma Companion-Dx → FDA PMA"
  | "CLIA LDT Registry → FDA PMA";

export const WATCHLIST_STAGES = [
  "Pre-Spinout / Academic Lab",
  "Incorporated · Grant-Backed ($0 VC)",
  "Pre-Seed / Angel-Backed",
] as const satisfies readonly WatchlistStage[];

export const WATCHLIST_INDICATIONS = [
  "Endometrial Cancer",
  "Ovarian Cancer",
  "Cervical Cancer",
  "Breast Cancer",
  "Urologic Oncology",
  "Endometriosis",
  "Maternal-Fetal",
  "Menopause & Endocrine",
  "Autoimmune & Metabolic",
  "Multi-System Exposome & Aging",
] as const satisfies readonly WatchlistIndication[];

export interface WatchlistCandidate {
  id: string;
  name: string;
  hqLocation: string;
  /** Incorporated spinout versus an academic lab project. */
  entityStatusNote: string;
  indication: WatchlistIndication;
  /** Assay format. Free text so a new matrix does not require a type edit. */
  modality: string;
  /** Example: cervicovaginal swab, peripheral plasma, dermal interstitial fluid. */
  biospecimenMatrix: string;
  institutionalPedigree: {
    institution: string;
    nonDilutiveBacking: string;
    sourceCitation: string;
    /** Public URL only. Omit when none is on file. */
    sourceUrl?: string;
  };
  stage: WatchlistStage;
  /** Concise clinical thesis. */
  oneLineWedge: string;
  clinicalThesis: {
    /** Analyte plus the pre-analytical or error-suppression control. */
    biologicalSignalAndControl: string;
    intendedUse: IntendedUseCategory;
    targetCohort: string;
    /** Invasive diagnostic step a negative result is meant to avoid. */
    procedureReplaced: string;
    /** Histopathologic reference standard. */
    goldStandardEndpoint: string;
    /** Design target: NPV for rule-out, or specificity/PPV for surveillance. */
    primaryStatisticalGate: string;
    healthEquityImpact: string;
  };
  payerAndRegulatory: {
    regulatoryPathway: RegulatoryPathway;
    /** CLIA launch, then AMA CPT PLA, then crosswalk or MolDX gapfill. */
    codingAndPricingStrategy: string;
    reimbursementBenchmark: string;
    catalyticMilestoneCheck: string;
  };
  acquirerOverlap: {
    /** Exact `name` values from the verified acquirer list. */
    matchedV11Acquirers: string[];
    strategicRationale: string;
    /** Late-stage comps. Not verified-file acquirer names unless also listed above. */
    publicBenchmarks: string;
  };
  observedEvidence: string[];
  analyticalInterpretation: string[];
  explicitUncertainty: string[];
}
