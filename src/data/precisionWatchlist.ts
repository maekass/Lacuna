import type { WatchlistCandidate } from "@/types/watchlist";

/**
 * Pre-Series A women's oncology notes.
 * This module is not an input to the verified deal file, headline census,
 * valuation peers, or dual-source badges. Citations without a public URL
 * omit `sourceUrl`.
 */
export const PRECISION_WATCHLIST: readonly WatchlistCandidate[] = [
  {
    id: "endoguard",
    name: "ENDOGuard",
    hqLocation: "Phoenix, AZ",
    entityStatusNote:
      "Incorporated spinout associated with the University of Arizona and Banner Health. Grant-backed, with $0 venture capital disclosed. Not an academic-lab project still housed only inside the university.",
    indication: "Endometrial Cancer",
    modality: "Cervicovaginal Metabolome / Microbiome Swab",
    biospecimenMatrix: "Cervicovaginal Swab",
    institutionalPedigree: {
      institution: "Univ. of Arizona / Banner Health",
      nonDilutiveBacking: "$250K Big Idea Challenge Award (Nov 2026)",
      sourceCitation:
        "Univ. of Arizona College of Medicine – Phoenix / Banner Health Big Idea Challenge announcement (Nov 2026)",
    },
    stage: "Incorporated · Grant-Backed ($0 VC)",
    oneLineWedge:
      "Cervicovaginal swab intended to rule out endometrial cancer in postmenopausal bleeding before an office endometrial biopsy.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Vaginal swab of the cervicovaginal metabolome plus a microbiome ratio (Prevotella/Porphyromonas vs. Lactobacillus), normalized against host swab cellularity and pH/antibiotic confounders.",
      intendedUse: "Symptomatic Triage (Rule-Out)",
      targetCohort: "Postmenopausal bleeding (PMB)",
      procedureReplaced:
        "Office endometrial biopsy (EMB, ~30% tissue insufficiency in postmenopausal women)",
      goldStandardEndpoint: "Hysteroscopy / D&C histopathology",
      primaryStatisticalGate:
        "≥98–99% NPV at ~5–10% PMB prevalence across endometrioid and non-endometrioid (serous) subtypes",
      healthEquityImpact:
        "Addresses rising endometrial cancer mortality in Black women, where transvaginal ultrasound (<4mm stripe) misses ~15–20% of non-endometrioid tumors",
    },
    payerAndRegulatory: {
      regulatoryPathway: "CLIA LDT First → FDA De Novo / PMA",
      codingAndPricingStrategy:
        "CLIA analytical validation → AMA CPT PLA (XXXXU) Crosswalk/Gapfill ($400–$900 target)",
      reimbursementBenchmark:
        "Compares against $350–$600 EMB + TVUS diagnostic bundle",
      catalyticMilestoneCheck:
        "$150K–$250K: Multi-site banked PMB swab validation (n=250) stratified by race & histology",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic", "LabCorp"],
      strategicRationale:
        "Hologic and LabCorp are exact names on the verified acquirer list and have acquired diagnostics businesses. The overlap is historical profile context for a cervicovaginal swab. It does not name a buyer.",
      publicBenchmarks:
        "PinkDx ($45M Series B, Dec 2026) validates endometrial swab appetite",
    },
    observedEvidence: [
      "Institution recorded on this note: Univ. of Arizona / Banner Health.",
      "Non-dilutive backing recorded on this note: $250K Big Idea Challenge Award (Nov 2026).",
      "Citation on file: Univ. of Arizona College of Medicine – Phoenix / Banner Health Big Idea Challenge announcement (Nov 2026). No source URL is stored.",
      "Stage recorded on this note: Incorporated · Grant-Backed ($0 VC).",
      "Biospecimen recorded on this note: cervicovaginal swab.",
    ],
    analyticalInterpretation: [
      "The thesis reads the metabolome and Prevotella/Porphyromonas versus Lactobacillus ratio, after cellularity and pH/antibiotic normalization, as a rule-out test in postmenopausal bleeding.",
      "A negative result is described as a way to avoid office endometrial biopsy. This note records about 30% tissue insufficiency for that biopsy in postmenopausal women. The named reference standard is hysteroscopy / D&C histopathology.",
      "The statistical gate is a design target: at least 98–99% NPV at about 5–10% postmenopausal-bleeding prevalence, across endometrioid and non-endometrioid (serous) subtypes. It is not a measured result in this note.",
      "The equity reading is rising endometrial cancer mortality in Black women, and a transvaginal-ultrasound stripe under 4 mm missing about 15–20% of non-endometrioid tumors.",
      "Hologic and LabCorp are listed because those strings are exact verified acquirer names. PinkDx ($45M Series B, Dec 2026) is a public benchmark in this note, not a verified acquirer row.",
    ],
    explicitUncertainty: [
      "No peer-reviewed performance file, CLIA validation report, or assigned CPT PLA code is cited here.",
      "The NPV, prevalence, tissue-insufficiency, and ultrasound-miss figures are statements in this note. They are not endpoints computed from the verified deal file.",
      "The Big Idea Challenge citation has no sourceUrl. This module does not re-fetch the announcement.",
      "PinkDx is not an acquirer name in the verified file, so it is not a Deals link.",
      "$0 VC disclosed means this note does not record a venture round. It does not prove absence of a round.",
    ],
  },
  {
    id: "detelladx",
    name: "DetellaDx",
    hqLocation: "Seattle, WA / Cambridge, MA",
    entityStatusNote:
      "Incorporated spinout of the University of Washington (CoMotion). Bootstrapped / pre-seed, with $0 venture capital disclosed. Not an unincorporated academic-lab project.",
    indication: "Ovarian Cancer",
    modality: "Error-Corrected Duplex Sequencing",
    biospecimenMatrix: "Non-Invasive / Peripheral Matrix",
    institutionalPedigree: {
      institution: "Univ. of Washington (CoMotion)",
      nonDilutiveBacking: "Bootstrapped / Pre-Seed ($0 VC disclosed)",
      sourceCitation:
        "Univ. of Washington CoMotion spinout disclosure (2025–2026)",
    },
    stage: "Incorporated · Grant-Backed ($0 VC)",
    oneLineWedge:
      "Error-corrected duplex sequencing aimed at precursor STIC signatures before peritoneal spread, to inform timing of risk-reducing salpingo-oophorectomy.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Error-corrected duplex sequencing (suppressing sequencing error rates <10^-6) isolating rare somatic/precursor molecular signatures associated with fallopian tube serous tubal intraepithelial carcinoma (STIC) lesions prior to peritoneal seeding.",
      intendedUse: "High-Risk Genetic Surveillance",
      targetCohort: "High-risk genetic carriers (BRCA1/2, RAD51C/D, BRIP1)",
      procedureReplaced:
        "Premature risk-reducing salpingo-oophorectomy (RRSO) / informs surgical timing",
      goldStandardEndpoint: "RRSO SEE-FIM serial sectioning pathology",
      primaryStatisticalGate:
        "Ultra-low VAF analytical LoD (<0.01%) with ≥99% per-test specificity to prevent false-positive oophorectomies",
      healthEquityImpact:
        "Expands non-invasive early surveillance for hereditary ovarian cancer carriers lacking reliable screening",
    },
    payerAndRegulatory: {
      regulatoryPathway: "CLIA LDT Registry → FDA PMA",
      codingAndPricingStrategy:
        "CLIA high-complexity LDT → AMA CPT PLA + MolDX Gapfill ($1,500–$2,500+ target)",
      reimbursementBenchmark:
        "High-risk genetic carrier surveillance vs. premature surgical menopause morbidity",
      catalyticMilestoneCheck:
        "$150K–$250K: Analytical sensitivity benchmark on banked BRCA RRSO specimens with occult STIC lesions",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic"],
      strategicRationale:
        "Hologic is an exact verified acquirer name with a diagnostics acquisition record. This note places DetellaDx upstream of blood-based ovarian tests named as public benchmarks. Those benchmarks are not Deals links, and this is not a named buyer.",
      publicBenchmarks:
        "Upstream precursor complement to blood-based ovarian diagnostics (Mercy BioAnalytics, AOA Dx)",
    },
    observedEvidence: [
      "Institution recorded on this note: Univ. of Washington (CoMotion).",
      "Backing recorded on this note: Bootstrapped / Pre-Seed ($0 VC disclosed).",
      "Citation on file: Univ. of Washington CoMotion spinout disclosure (2025–2026). No source URL is stored.",
      "Stage recorded on this note: Incorporated · Grant-Backed ($0 VC).",
      "Modality recorded on this note: error-corrected duplex sequencing on a non-invasive / peripheral matrix.",
    ],
    analyticalInterpretation: [
      "The thesis reads duplex sequencing, with sequencing error held below 10^-6, as a way to isolate rare somatic or precursor signatures tied to fallopian-tube STIC lesions before peritoneal seeding.",
      "Intended use is high-risk genetic surveillance in BRCA1/2, RAD51C/D, and BRIP1 carriers, to inform timing of risk-reducing salpingo-oophorectomy rather than a premature operation.",
      "The named reference standard is RRSO SEE-FIM serial sectioning pathology. The statistical gate is a design target: analytical limit of detection under 0.01% variant allele fraction and at least 99% per-test specificity, so a false positive does not lead to oophorectomy.",
      "The equity reading is non-invasive surveillance for hereditary ovarian cancer carriers who lack a reliable screening test.",
      "Hologic is listed because that string is an exact verified acquirer name. Mercy BioAnalytics and AOA Dx are public benchmarks in this sentence, not acquirer chips.",
    ],
    explicitUncertainty: [
      "No analytical validation report, banked-specimen result, or CLIA menu listing is cited here. The limit of detection and specificity figures are design targets.",
      "The CoMotion citation has no sourceUrl. This module does not re-fetch the disclosure.",
      "Mercy BioAnalytics is not an exact verified acquirer name. The verified file has a separate company row named Mercy Bio. This note does not merge those strings.",
      "AOA Dx is a company row in the verified file, not an acquirer. This note does not open a Deals filter for that name.",
      "$0 VC disclosed means this note does not record a venture round. It does not prove absence of a round.",
    ],
  },
  {
    id: "curiva",
    name: "Curiva (diaPatch™)",
    hqLocation: "New England / South Bend, IN",
    entityStatusNote:
      "Independent medtech project with gyn-onc angel backing. Pre-seed / angel-backed. Not described as a university spinout or an academic-lab project.",
    indication: "Cervical Cancer",
    modality: "Dermal ISF MicroRNA Microneedle",
    biospecimenMatrix: "Dermal Interstitial Fluid (ISF)",
    institutionalPedigree: {
      institution: "Independent Medtech / Gyn-Onc Angels",
      nonDilutiveBacking: "~$300K Non-Dilutive Grants + ~$100K Angel",
      sourceCitation:
        "Public pitch & non-dilutive grant disclosures (2025–2026)",
    },
    stage: "Pre-Seed / Angel-Backed",
    oneLineWedge:
      "Dermal microneedle patch that reads host microRNA in interstitial fluid at the point of care, to triage an abnormal Pap or hrHPV-positive result before a separate colposcopy visit.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Stratum-corneum dermal microneedle patch sampling microliter-scale (~1–10 uL) blood-free ISF with RNase stabilization for rapid (<30 min) host microRNA quantification (miR-21, miR-34a, miR-155).",
      intendedUse: "Adjunctive Point-of-Care Triage",
      targetCohort: "Abnormal Pap / hrHPV-positive patients",
      procedureReplaced: "Multi-visit colposcopy bottleneck & patient drop-off",
      goldStandardEndpoint:
        "Colposcopy-directed biopsy histopathology (CIN2+/CIN3+)",
      primaryStatisticalGate:
        "≥95% sensitivity for CIN2/3+ with ≥98% NPV for CIN3+ at point of care",
      healthEquityImpact:
        "Eliminates multi-week follow-up loss in rural and safety-net OB-GYN clinics",
    },
    payerAndRegulatory: {
      regulatoryPathway: "FDA 510(k) / De Novo + CLIA Waiver (POC Device)",
      codingAndPricingStrategy:
        "FDA hardware/assay clearance + CLIA Waiver for in-clinic OB-GYN billing",
      reimbursementBenchmark:
        "Must clear OB-GYN clinic margin vs. in-office colposcopy (CPT 57454, ~$250–$450)",
      catalyticMilestoneCheck:
        "$100K–$250K: FDA Pre-Submission (Q-Sub) regulatory package & OB-GYN usability testing",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic"],
      strategicRationale:
        "Hologic is an exact verified acquirer name and has acquired women's health diagnostics and devices. Ananya Health is a public benchmark in this note, not a verified acquirer, so it is not a Deals link.",
      publicBenchmarks:
        "Complements point-of-care cervical precancer intervention platforms (Ananya Health)",
    },
    observedEvidence: [
      "Institution recorded on this note: Independent Medtech / Gyn-Onc Angels.",
      "Backing recorded on this note: about $300K non-dilutive grants plus about $100K angel.",
      "Citation on file: Public pitch & non-dilutive grant disclosures (2025–2026). No source URL is stored.",
      "Stage recorded on this note: Pre-Seed / Angel-Backed.",
      "Biospecimen recorded on this note: dermal interstitial fluid sampled by a microneedle patch.",
    ],
    analyticalInterpretation: [
      "The thesis reads a stratum-corneum microneedle patch, collecting about 1–10 uL of blood-free interstitial fluid with RNase stabilization, as a point-of-care read of miR-21, miR-34a, and miR-155 in under 30 minutes.",
      "Intended use is adjunctive triage after an abnormal Pap or hrHPV-positive result, separating immediate colposcopy from surveillance in one visit.",
      "The named reference standard is colposcopy-directed biopsy histopathology (CIN2+/CIN3+). The statistical gate is a design target: at least 95% sensitivity for CIN2/3+ and at least 98% NPV for CIN3+ at the point of care.",
      "The equity sentence says the patch eliminates multi-week follow-up loss in rural and safety-net OB-GYN clinics. That is the thesis, not a measured access result.",
      "Hologic is listed because that string is an exact verified acquirer name. Ananya Health is a public benchmark, not a Deals link.",
    ],
    explicitUncertainty: [
      "No analytical file, usability study, or FDA Q-Submission record is cited here. Sensitivity and NPV figures are design targets.",
      "The pitch and grant citation has no sourceUrl. This module does not re-fetch those disclosures.",
      "“Eliminates multi-week follow-up loss” is the recorded thesis. This note does not report a measured reduction in loss to follow-up.",
      "Ananya Health is not an acquirer name in the verified file.",
      "Grant and angel amounts are recorded as approximate figures in this note.",
    ],
  },
  {
    id: "duke-lynch-endometrial",
    name: "Duke Lynch Syndrome Endometrial Assay",
    hqLocation: "Durham, NC",
    entityStatusNote:
      "Academic-lab project in the Duke University School of Medicine (Counter Lab). Pre-spinout. Not an incorporated company. No venture round is recorded on this note.",
    indication: "Endometrial Cancer",
    modality: "MSI / Somatic ctDNA Liquid Biopsy",
    biospecimenMatrix: "Peripheral Plasma",
    institutionalPedigree: {
      institution: "Duke Univ. School of Medicine (Counter Lab)",
      nonDilutiveBacking: "Inaugural ECRF Seed Grant (Nov 2026)",
      sourceCitation:
        "Endometrial Cancer Research Foundation (ECRF) inaugural seed grant announcement (Nov 2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "Peripheral-plasma assay for MSI-H and frameshift ctDNA in Lynch syndrome carriers, aimed at standing in for the annual surveillance endometrial biopsy.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Blood-based liquid biopsy targeting microsatellite instability (MSI-H) and frameshift neoantigen/ctDNA signatures in germline mismatch-repair (MLH1, MSH2, MSH6, PMS2) carriers, while filtering background clonal hematopoiesis (CHIP).",
      intendedUse: "High-Risk Genetic Surveillance",
      targetCohort:
        "Lynch syndrome women (40%–60% lifetime endometrial cancer risk)",
      procedureReplaced: "Painful annual surveillance endometrial biopsies",
      goldStandardEndpoint:
        "Surveillance endometrial biopsy / hysterectomy pathology",
      primaryStatisticalGate:
        "≥90% Stage I sensitivity at ≥98% specificity across longitudinal 6–12 month intervals",
      healthEquityImpact:
        "Replaces invasive annual office biopsies that drive poor surveillance adherence in Lynch carriers",
    },
    payerAndRegulatory: {
      regulatoryPathway: "CLIA LDT First → FDA De Novo / PMA",
      codingAndPricingStrategy:
        "University IP spinout → CLIA validation → AMA CPT PLA + MolDX Gapfill",
      reimbursementBenchmark: "Annual hereditary cancer surveillance bundle",
      catalyticMilestoneCheck:
        "$100K: Duke OTC IP license, company formation & 50-patient longitudinal Lynch plasma pilot",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["LabCorp"],
      strategicRationale:
        "LabCorp is an exact name on the verified acquirer list and has acquired diagnostics businesses. The overlap is historical profile context for a plasma assay in Lynch syndrome surveillance. It does not name a buyer.",
      publicBenchmarks: "Hereditary cancer liquid biopsy monitoring",
    },
    observedEvidence: [
      "Institution recorded on this note: Duke Univ. School of Medicine (Counter Lab).",
      "Location recorded on this note: Durham, NC.",
      "Non-dilutive backing recorded on this note: Inaugural ECRF Seed Grant (Nov 2026).",
      "Citation on file: Endometrial Cancer Research Foundation (ECRF) inaugural seed grant announcement (Nov 2026). No source URL is stored.",
      "Stage recorded on this note: Pre-Spinout / Academic Lab.",
      "Biospecimen recorded on this note: peripheral plasma.",
    ],
    analyticalInterpretation: [
      "The thesis reads MSI-H and frameshift neoantigen/ctDNA signatures in MLH1, MSH2, MSH6, and PMS2 carriers, after filtering clonal hematopoiesis, as surveillance for Lynch syndrome.",
      "Intended use is high-risk genetic surveillance. A result is described as a way to avoid annual surveillance endometrial biopsy. The named reference is surveillance endometrial biopsy or hysterectomy pathology.",
      "The statistical gate is a design target: at least 90% Stage I sensitivity and at least 98% specificity across 6–12 month intervals. It is not a measured result in this note.",
      "The cohort sentence records a 40%–60% lifetime endometrial cancer risk for Lynch syndrome women. That figure is stated here. It is not computed from the verified deal file.",
      "The equity sentence says the assay replaces invasive annual office biopsies that drive poor surveillance adherence. That is the thesis, not a measured adherence result.",
      "LabCorp is listed because that string is an exact verified acquirer name. Hereditary cancer liquid biopsy monitoring is a public benchmark phrase, not an acquirer chip.",
    ],
    explicitUncertainty: [
      "No analytical validation file, CLIA menu listing, or assigned CPT PLA code is cited here. Sensitivity and specificity figures are design targets.",
      "The ECRF citation has no sourceUrl. This module does not re-fetch the announcement.",
      "The project is recorded as pre-spinout. This note does not record a formed company, an OTC license, or a completed plasma pilot.",
      "“Replaces invasive annual office biopsies” and the adherence claim are the recorded thesis. This note does not report a measured change in surveillance adherence.",
      "LabCorp is profile context on this note. It is not a named buyer. No other verified acquirer name is recorded as a match.",
      "The lifetime-risk range is a statement in this note, not an endpoint from the verified file.",
    ],
  },
  {
    id: "femsmaht-wyss",
    name: "FemSmaht (Wyss Institute)",
    hqLocation: "Boston, MA",
    entityStatusNote:
      "Academic translational validation program at Harvard's Wyss Institute (pre-spinout)",
    indication: "Endometriosis",
    modality: "Menstrual Effluent Multi-Omic & Cellular Assay",
    biospecimenMatrix: "At-Home Collected Menstrual Fluid",
    institutionalPedigree: {
      institution: "Wyss Institute at Harvard University",
      nonDilutiveBacking:
        "Wyss Women's Health Catalyst / Institutional Validation",
      sourceCitation: "Wyss Institute FemSmaht Study public protocol (2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "Non-invasive menstrual effluent diagnostic eliminating the 7–10 year surgical delay in endometriosis.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Profiles shed endometrial stromal/immune cell signatures and molecular biomarkers in menstrual effluent normalized against cycle phase and cellular viability controls",
      intendedUse: "Symptomatic Triage (Rule-Out)",
      targetCohort:
        "Reproductive-aged women (18–64) presenting with chronic pelvic pain or dysmenorrhea",
      procedureReplaced: "Diagnostic laparoscopy under general anesthesia",
      goldStandardEndpoint:
        "Laparoscopic visualization with histopathologic lesion confirmation",
      primaryStatisticalGate:
        "≥90% sensitivity across superficial peritoneal and deep infiltrating endometriosis with ≥90% NPV",
      healthEquityImpact:
        "Eliminates surgical gatekeeping and compresses the 7–10 year diagnostic delay across primary care and OB-GYN settings",
    },
    payerAndRegulatory: {
      regulatoryPathway: "CLIA LDT First → FDA De Novo / PMA",
      codingAndPricingStrategy:
        "Spinout IP from Harvard OTD → CLIA lab launch → AMA CPT PLA (XXXXU) Crosswalk/Gapfill ($600–$1,200 target)",
      reimbursementBenchmark:
        "Avoids $6,000–$12,000+ diagnostic laparoscopy and years of fragmented specialty visits",
      catalyticMilestoneCheck:
        "$150K–$250K: Locked classifier validation on multi-cycle menstrual effluent cohort (n=200) vs. laparoscopic controls",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic", "LabCorp", "Organon"],
      strategicRationale:
        "Hologic, LabCorp, and Organon are exact names on the verified acquirer list. The overlap is historical profile context for a menstrual-fluid assay. It does not name a buyer.",
      publicBenchmarks:
        "Validates menstrual-fluid diagnostic category alongside early-stage epigenetic/proteomic peers",
    },
    observedEvidence: [
      "Active Wyss Institute IRB-approved human menstrual fluid collection study (FemSmaht) enrolling endometriosis-positive and control cohorts in Boston.",
    ],
    analyticalInterpretation: [
      "Menstrual effluent provides direct, non-invasive access to shed endometrial tissue microenvironment without peritoneal surgical sampling.",
    ],
    explicitUncertainty: [
      "Pre-spinout academic program; commercial entity formation, locked assay panel, and multi-site prospective PPV/NPV are not yet disclosed.",
    ],
  },
  {
    id: "menosense-wyss",
    name: "MenoSense (Wyss / MIT / BWH)",
    hqLocation: "Boston, MA",
    entityStatusNote:
      "2026–2027 Wyss Institute Validation Project (Harvard, MIT & Brigham and Women's Hospital)",
    indication: "Menopause & Endocrine",
    modality: "Hydrogel Microneedle ISF Hormone Patch + Reader",
    biospecimenMatrix: "Dermal Interstitial Fluid (ISF)",
    institutionalPedigree: {
      institution: "Wyss Institute / MIT / Brigham & Women's Hospital",
      nonDilutiveBacking:
        "Harvard Office of the Vice Provost for Research (2026–2027 Validation Project)",
      sourceCitation:
        "Wyss Institute 2026–2027 Validation Projects announcement (July 2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "Minimally invasive hydrogel microneedle patch tracking longitudinal perimenopause hormone dynamics at home.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Swelling hydrogel microneedle array samples dermal ISF paired with a compact reader quantifying three reproductive hormones longitudinally, calibrated against serum reference curves",
      intendedUse: "Adjunctive Point-of-Care Triage",
      targetCohort:
        "Perimenopausal and menopausal women (~2M U.S. women entering transition annually) with vasomotor, sleep, or cognitive symptoms",
      procedureReplaced:
        "Repeated episodic venous phlebotomy snapshots that miss rapid hormonal volatility",
      goldStandardEndpoint:
        "LC-MS/MS venous serum estradiol, progesterone, and FSH/LH reference panels",
      primaryStatisticalGate:
        "Analytical CV <10% across longitudinal home measurements with strong concordance (r ≥ 0.90) to venous LC-MS/MS",
      healthEquityImpact:
        "Replaces symptom-only guesswork with objective endocrine trajectories to guide precision HRT dosing",
    },
    payerAndRegulatory: {
      regulatoryPathway: "FDA 510(k) / De Novo + CLIA Waiver (POC Device)",
      codingAndPricingStrategy:
        "510(k) predicate pathway for quantitative hormone immunoassays + home-use OTC/Rx device clearance",
      reimbursementBenchmark:
        "Remote patient monitoring (CPT 99453/99454/99457) + longitudinal endocrine panel billing",
      catalyticMilestoneCheck:
        "$150K–$250K: Human feasibility study comparing hydrogel microneedle reader outputs vs. serial venous draws in perimenopausal women",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic", "Organon"],
      strategicRationale:
        "Hologic and Organon are exact names on the verified acquirer list. The overlap is historical profile context for a hormone-monitoring patch. It does not name a buyer.",
      publicBenchmarks:
        "Follows post-2025 FDA HRT label modernization and renewed pharma investment in menopause",
    },
    observedEvidence: [
      "Selected as a 2026–2027 Wyss Institute Validation Project led by Natalie Artzi, Jim Collins, and Kathryn Rexrode (BWH) with Harvard OVPR backing.",
    ],
    analyticalInterpretation: [
      "Hydrogel microneedles overcome low-volume ISF extraction barriers without blood draw pain.",
    ],
    explicitUncertainty: [
      "Pre-spinout academic validation project; commercial hardware BOM cost and FDA predicate strategy remain pre-disclosure.",
    ],
  },
  {
    id: "wyss-pas-diagnostic",
    name: "Wyss Placenta Accreta Spectrum (PAS) Diagnostic",
    hqLocation: "Boston, MA",
    entityStatusNote:
      "Academic translational program at Harvard's Wyss Institute (pre-spinout)",
    indication: "Maternal-Fetal",
    modality: "Maternal Plasma Proteomic / Molecular Panel",
    biospecimenMatrix: "Maternal Peripheral Plasma",
    institutionalPedigree: {
      institution: "Wyss Institute at Harvard University",
      nonDilutiveBacking: "Wyss Women's Health Catalyst Translational Program",
      sourceCitation:
        "Wyss Institute Women's Health technology portfolio (2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "First/second-trimester maternal blood test detecting occult placenta accreta spectrum before delivery hemorrhage.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Quantifies placenta-derived circulating protein/molecular signatures in maternal plasma reflecting abnormal trophoblast invasion into the myometrium, normalized for gestational age and prior cesarean status",
      intendedUse: "Asymptomatic Screening",
      targetCohort:
        "Pregnant patients with prior cesarean delivery, placenta previa, or IVF history—plus unscreened pregnancies",
      procedureReplaced:
        "Emergency intrapartum diagnosis during massive obstetric hemorrhage; supplements inconclusive ultrasound/MRI",
      goldStandardEndpoint:
        "Delivery placental histopathology and surgical/clinical accreta grading",
      primaryStatisticalGate:
        "≥90% sensitivity and ≥95% NPV to enable planned tertiary-center multidisciplinary cesarean hysterectomy",
      healthEquityImpact:
        "Over 50% of PAS cases go undetected before delivery; early blood triage prevents maternal mortality in community hospitals",
    },
    payerAndRegulatory: {
      regulatoryPathway: "CLIA LDT First → FDA De Novo / PMA",
      codingAndPricingStrategy:
        "CLIA high-complexity LDT launch → AMA CPT PLA code + Medicaid/commercial prenatal coverage",
      reimbursementBenchmark:
        "Avoids $50,000–$150,000+ ICU/massive transfusion maternal morbidity events",
      catalyticMilestoneCheck:
        "$150K–$250K: Multi-center banked maternal plasma validation across gestational windows (16–28 weeks)",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["LabCorp", "Hologic"],
      strategicRationale:
        "LabCorp and Hologic are exact names on the verified acquirer list. The overlap is historical profile context for a maternal plasma assay. It does not name a buyer.",
      publicBenchmarks:
        "Mirrors prenatal preeclampsia blood biomarker commercialization",
    },
    observedEvidence: [
      "Active translational technology program within Wyss Institute's Women's Health Catalyst addressing the 10-fold rise in PAS incidence.",
    ],
    analyticalInterpretation: [
      "Plug-and-play workflow fit with existing second-trimester maternal serum screening blood draws.",
    ],
    explicitUncertainty: [
      "Pre-spinout academic program; prospective sensitivity in non-previa pregnancies requires multi-site validation.",
    ],
  },
  {
    id: "homescope-mgb",
    name: "HomeScope (MGB / HMS HealthTech)",
    hqLocation: "Boston, MA",
    entityStatusNote:
      "Incubated inside Harvard Medical School HealthTech Fellowship & Harvard Innovation Labs (2026)",
    indication: "Urologic Oncology",
    modality: "At-Home Single-Use Digital Cystoscopy System",
    biospecimenMatrix: "Direct Urothelial Optical Imaging",
    institutionalPedigree: {
      institution: "Mass General Brigham / Harvard Medical School",
      nonDilutiveBacking: "HMS HealthTech Fellowship & Harvard i-lab (2026)",
      sourceCitation:
        "HMS HealthTech Fellowship / Harvard Innovation Labs cohort listing (2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "At-home digital cystoscopy device solving high surveillance drop-off in recurrent bladder cancer.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Miniaturized flexible optical imaging catheter designed for patient self-administered bladder surveillance with automated image quality verification.",
      intendedUse: "High-Risk Genetic Surveillance",
      targetCohort:
        "Non-muscle-invasive bladder cancer (NMIBC) survivors requiring quarterly in-office cystoscopy surveillance (women frequently diagnosed at later stages).",
      procedureReplaced:
        "Painful, high-cost quarterly in-clinic flexible cystoscopies (CPT 52000).",
      goldStandardEndpoint:
        "Urologist white-light cystoscopy and TURBT biopsy histopathology.",
      primaryStatisticalGate:
        "≥95% sensitivity for papillary recurrence >3mm with ≥98% patient usability/completion rate.",
      healthEquityImpact:
        "Eliminates travel burden and painful office procedures that cause high surveillance non-adherence.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "FDA 510(k) / De Novo (Imaging / Hardware)",
      codingAndPricingStrategy:
        "FDA 510(k) predicate pathway via existing single-use digital cystoscopes + remote urologist interpretation CPT.",
      reimbursementBenchmark:
        "Compares against $400–$900 facility/office cystoscopy bundle.",
      catalyticMilestoneCheck:
        "$150K–$250K: Human-factors usability study and FDA Pre-Submission (Q-Sub) alignment.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic", "LabCorp"],
      strategicRationale:
        "Aligns with diagnostics and minimally invasive surgical acquirers expanding into outpatient urology/oncology surveillance.",
      publicBenchmarks: "Follows single-use digital endoscopy adoption.",
    },
    observedEvidence: [
      "Led by MGB Urologic Oncology Fellow Emily Huang, MD inside the 2025–2026 HMS HealthTech Fellowship and Harvard i-lab.",
    ],
    analyticalInterpretation: [
      "Strong clinical pull from urologic oncologists facing severe clinic cystoscopy backlog.",
    ],
    explicitUncertainty: [
      "Pre-seed fellowship project; sterilization/single-use COGS and home-use FDA human-factors bar remain to be proven.",
    ],
  },
  {
    id: "avant-genomics",
    name: "Avant Genomics",
    hqLocation: "Charlottesville, VA",
    entityStatusNote:
      "Incorporated UVA spinout at Commonwealth Bio Accelerator (North Fork Research Park)",
    indication: "Ovarian Cancer",
    modality: "Automated Microfluidic cfDNA Sample Preparation Platform",
    biospecimenMatrix: "Peripheral Plasma (cfDNA)",
    institutionalPedigree: {
      institution: "University of Virginia (LVG / Coulter / CvilleBioHub)",
      nonDilutiveBacking:
        "UVA Seed Fund, VIPC, UVA Comprehensive Cancer Center AIF & NSF I-Corps",
      sourceCitation:
        "UVA Licensing & Ventures Group & CvilleBioHub announcements (2025–2026)",
    },
    stage: "Incorporated · Grant-Backed ($0 VC)",
    oneLineWedge:
      "Automated microfluidic cfDNA extraction & prep eliminating pre-analytical loss in low-shedding liquid biopsies.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Microfluidic acoustic/centrifugal sample preparation from James Landers' lab automating plasma cfDNA isolation with high recovery and minimal genomic DNA contamination.",
      intendedUse: "Symptomatic Triage (Rule-Out)",
      targetCohort:
        "Early-stage liquid biopsy assays (including gynecologic and ovarian cancers) limited by low circulating tumor DNA yield.",
      procedureReplaced:
        "Manual, multi-hour column/bead cfDNA extraction workflows prone to operator variability and yield loss.",
      goldStandardEndpoint:
        "cfDNA recovery efficiency, fragment-size integrity (167 bp nucleosomal peak), and downstream sequencing concordance.",
      primaryStatisticalGate:
        "≥2x recovery improvement at low input volumes with <5% inter-run CV.",
      healthEquityImpact:
        "Enables decentralized CLIA labs and regional cancer centers to run high-sensitivity liquid biopsies without massive robotic capital.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "RUO / Pharma Companion-Dx → FDA PMA",
      codingAndPricingStrategy:
        "Initial RUO/CLIA lab workflow instrumentation & consumables revenue (no direct CPT dependency), followed by IVD kitting.",
      reimbursementBenchmark:
        "Captures per-sample consumable margin across CLIA liquid biopsy labs.",
      catalyticMilestoneCheck:
        "$150K–$250K: External CLIA lab beta validation comparing cfDNA recovery in Stage I gynecologic oncology plasma.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic", "LabCorp"],
      strategicRationale:
        "Essential sample-prep infrastructure for centralized reference labs and diagnostics acquirers scaling liquid biopsy menus.",
      publicBenchmarks:
        "Co-founded by UVA analytical chemistry PhDs Rachelle Turiello and Renna Nouwairi.",
    },
    observedEvidence: [
      "Incorporated UVA spinout backed by UVA LVG Seed Fund, VIPC, and UVA Cancer Center; operating at Commonwealth Bio Accelerator in Charlottesville.",
    ],
    analyticalInterpretation: [
      "Pre-analytical cfDNA yield is the #1 physical bottleneck in Stage I ovarian and endometrial liquid biopsies.",
    ],
    explicitUncertainty: [
      "Platform-enabling tool; commercial traction depends on securing anchor CLIA lab and IVD kit partnerships.",
    ],
  },
  {
    id: "mosaic-uva",
    name: "MOSAIC Sex-Specific Systems Platform (UVA)",
    hqLocation: "Charlottesville, VA",
    entityStatusNote:
      "NIH-funded translational computational platform at UVA Biomedical Engineering (pre-spinout)",
    indication: "Autoimmune & Metabolic",
    modality: "Multi-Omic Sex-Specific Host-Microbiome Modeling",
    biospecimenMatrix: "Vaginal Microbiome & Multi-Omic Clinical Cohorts",
    institutionalPedigree: {
      institution: "University of Virginia (Dept. of Biomedical Engineering)",
      nonDilutiveBacking:
        "$4M Initial Installment of up to $12M NIH Award (Sept 2026)",
      sourceCitation:
        "University of Virginia / NIH award announcement (Sept 2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "Computational sex-specific biomarker & drug-response platform targeting bacterial vaginosis and PCOS/menopause MASLD.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Integrates hormonal, genomic, metabolomic, and microbiome data (led by Jason Papin, PhD) to stratify treatment response and recurrence in bacterial vaginosis (BV, affecting ~29% of U.S. women) and PCOS/menopause-linked MASLD.",
      intendedUse: "Adjunctive Point-of-Care Triage",
      targetCohort:
        "Women with recurrent bacterial vaginosis or PCOS/menopausal metabolic dysfunction-associated steatotic liver disease.",
      procedureReplaced:
        "Trial-and-error empiric antibiotic regimens in recurrent BV and late-stage liver fibrosis biopsies.",
      goldStandardEndpoint:
        "Nugent/Amsel clinical cure durability in BV and MRI-PDFF / biopsy staging in female MASLD.",
      primaryStatisticalGate:
        "Validated multi-omic predictive signature separating antibiotic responders vs. high-recurrence phenotypes.",
      healthEquityImpact:
        "Directly models female-specific hormonal and microbiome interactions historically excluded from drug trials.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "RUO / Pharma Companion-Dx → FDA PMA",
      codingAndPricingStrategy:
        "Companion diagnostic / pharma biomarker licensing + CLIA microbiome/metabolite stratification assay.",
      reimbursementBenchmark:
        "Pairs with existing molecular vaginitis panels (CPT 87798/87481) and non-invasive liver diagnostics.",
      catalyticMilestoneCheck:
        "$150K–$250K: Spinout scoping and retrospective biomarker validation on UVA clinical BV/MASLD cohorts.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic", "LabCorp", "Organon"],
      strategicRationale:
        "Hologic and LabCorp dominate molecular vaginitis testing; predictive recurrence stratification creates high-margin reflex testing.",
      publicBenchmarks:
        "Backed by up to $12M in NIH funding starting Sept 2026.",
    },
    observedEvidence: [
      "UVA researchers led by Jason Papin received $4M first installment of an NIH award up to $12M in Sept 2026 to build MOSAIC.",
    ],
    analyticalInterpretation: [
      "Translates directly into companion diagnostics for recurrent BV and female-specific cardiometabolic therapeutics.",
    ],
    explicitUncertainty: [
      "Early NIH consortium build (Sept 2026); commercial spinout entity and proprietary IP licensing path are not yet formed.",
    ],
  },
  {
    id: "calidar-duke",
    name: "Calidar (Eidos Prism)",
    hqLocation: "Durham / Research Triangle Park, NC",
    entityStatusNote:
      "Incorporated Duke University medtech spinout preparing 2027 pivotal trial",
    indication: "Breast Cancer",
    modality: "Volumetric X-Ray Diffraction (VXD) Molecular Breast Imaging",
    biospecimenMatrix: "Non-Invasive In Vivo Breast Tissue Diffraction",
    institutionalPedigree: {
      institution: "Duke University Spinout (RTP)",
      nonDilutiveBacking:
        "Grant & Early Angel-Backed; First-in-Human Study Initiated (Aug 2025)",
      sourceCitation:
        "Duke spinout & first-in-human clinical study disclosures (2025–2026)",
    },
    stage: "Pre-Seed / Angel-Backed",
    oneLineWedge:
      "4D volumetric X-ray diffraction analyzing molecular tissue signatures in dense breasts without biopsy.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Applies Volumetric X-Ray Diffraction (Eidos Prism) to measure molecular/structural scattering signatures of breast lesions in vivo, resolving benign vs. malignant tissue in dense breasts.",
      intendedUse: "Adjunctive Point-of-Care Triage",
      targetCohort:
        "Women with dense breast tissue (BI-RADS C/D) and indeterminate mammography/ultrasound findings.",
      procedureReplaced:
        "Unnecessary stereotactic and ultrasound-guided core needle breast biopsies (~70–80% of breast biopsies are benign).",
      goldStandardEndpoint:
        "Core needle biopsy histopathology and 12-month imaging follow-up.",
      primaryStatisticalGate:
        "≥98% NPV to safely downgrade BI-RADS 4A/4B lesions and cut benign biopsy rates by >40%.",
      healthEquityImpact:
        "Eliminates high false-positive biopsy anxiety and access bottlenecks for the ~45% of women with dense breasts.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "FDA PMA / De Novo (Class II/III Diagnostic)",
      codingAndPricingStrategy:
        "FDA De Novo/PMA clearance → Category I/III CPT diagnostic breast imaging code.",
      reimbursementBenchmark:
        "Compares against $1,500–$3,500 image-guided breast biopsy + pathology episode cost.",
      catalyticMilestoneCheck:
        "$250K: First-in-human data readout and multi-site 2027 pivotal trial site activation.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic"],
      strategicRationale:
        "Hologic is the dominant global mammography/breast biopsy incumbent (Biotheranostics, Faxitron, Somatex acquisitions).",
      publicBenchmarks:
        "Founded by CEO Stefan Stryker and CTO Josh Carpenter out of Duke; launched first-in-human study at Baptist Health Hardin in Aug 2025.",
    },
    observedEvidence: [
      "Duke spinout in RTP; initiated first-in-human clinical study in Aug 2025 ahead of a planned 2027 multi-site U.S. pivotal trial.",
    ],
    analyticalInterpretation: [
      "Solves the #1 clinical pain point in dense-breast screening: benign biopsy over-referral.",
    ],
    explicitUncertainty: [
      "Hardware capital equipment cycle and FDA pivotal trial sample size/cost require institutional syndicate backing.",
    ],
  },
  {
    id: "callascope-duke",
    name: "Callascope / CARE AI (Duke GWHT)",
    hqLocation: "Durham, NC",
    entityStatusNote:
      "Translational device & AI program at Duke Center for Global Women's Health Technologies",
    indication: "Cervical Cancer",
    modality: "Speculum-Free Self-Imaging + CARE Risk AI",
    biospecimenMatrix: "In Vivo Cervical Optical & Contrast-Kinetics Imaging",
    institutionalPedigree: {
      institution: "Duke Univ. Pratt School of Engineering / Duke OB-GYN",
      nonDilutiveBacking: "NIH / Foundation Translational Grants (2025–2026)",
      sourceCitation:
        "Duke Pratt / Duke OB-GYN & Nature Scientific Reports publications (2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "Speculum-free self-inserted cervical imager with real-time AI risk scoring for single-visit triage.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Speculum-free, slim-profile digital imager (Callascope) paired with Colposcopy Automated Risk Evaluation (CARE) deep-learning algorithm analyzing acetic acid/contrast uptake kinetics.",
      intendedUse: "Adjunctive Point-of-Care Triage",
      targetCohort:
        "Under-screened women and hrHPV+ patients in rural U.S. and low-resource clinics lacking colposcopy specialists.",
      procedureReplaced:
        "Painful metal speculum exams and multi-visit colposcopy referral drop-off.",
      goldStandardEndpoint:
        "Colposcopy-directed biopsy histopathology (CIN2+/CIN3+).",
      primaryStatisticalGate:
        "Non-inferior sensitivity/specificity to expert physician colposcopy with ≥90% patient self-insertion acceptability.",
      healthEquityImpact:
        "Directly eliminates speculum trauma and specialist bottlenecks in rural Medicaid and safety-net clinics.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "FDA 510(k) / De Novo (Imaging / Hardware)",
      codingAndPricingStrategy:
        "Builds on FDA 510(k)-cleared Pocket Colposcope predicate; bills under colposcopy/cervical imaging CPT codes.",
      reimbursementBenchmark:
        "Enables primary care / FQHC clinics to capture $250–$450 colposcopy triage reimbursement.",
      catalyticMilestoneCheck:
        "$150K–$250K: U.S. FQHC/primary care clinical concordance study for speculum-free Callascope + CARE AI.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic"],
      strategicRationale:
        "Pairs naturally with HPV primary screening incumbents (Hologic ThinPrep/Aptima) seeking point-of-care triage.",
      publicBenchmarks:
        "Developed by Nimmi Ramanujam, PhD and Megan Huchko, MD, MPH at Duke; prior Pocket Colposcope deployed across 8,000+ women.",
    },
    observedEvidence: [
      "Published speculum-free Callascope clinical feasibility and CARE AI validation data in 2026 out of Duke GWHT.",
    ],
    analyticalInterpretation: [
      "Combines hardware usability breakthrough (no speculum) with AI decision support for non-specialist providers.",
    ],
    explicitUncertainty: [
      "Currently operated via academic/foundation translation (Calla Health Foundation); U.S. commercial entity structure requires clarification.",
    ],
  },
  {
    id: "stanford-biodesign-poc-biomarker",
    name: "Triple Ring / Stanford Biodesign Women's POC Platform",
    hqLocation: "Menlo Park / Stanford, CA",
    entityStatusNote:
      "Early-stage diagnostic concept co-developed by former Stanford Biodesign Innovation Fellows at Triple Ring",
    indication: "Menopause & Endocrine",
    modality: "CLIA-Waived Semi-Quantitative At-Home Biomarker Reader",
    biospecimenMatrix: "Capillary Fingerstick / Non-Invasive Home Sample",
    institutionalPedigree: {
      institution: "Stanford Biodesign Alumni / Triple Ring Technologies",
      nonDilutiveBacking: "Venture Studio Concept / Pre-Seed Formation (2026)",
      sourceCitation:
        "Triple Ring Technologies / Stanford Biodesign case disclosure (2026)",
    },
    stage: "Pre-Spinout / Academic Lab",
    oneLineWedge:
      "Low-cost, CLIA-waived semi-quantitative home biomarker platform built via Stanford Biodesign needs-finding.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Semi-quantitative optical/electrochemical cartridge reader engineered for low-cost, CLIA-waived home measurement of longitudinal female endocrine/inflammatory biomarkers.",
      intendedUse: "Adjunctive Point-of-Care Triage",
      targetCohort:
        "Women managing chronic hormonal, perimenopausal, or inflammatory conditions requiring serial biomarker titration.",
      procedureReplaced:
        "High-cost central-lab mail-in kits ($150–$300/test) with multi-day turnaround delays.",
      goldStandardEndpoint:
        "Central-lab CLIA reference analyzer concordance across clinically actionable thresholds.",
      primaryStatisticalGate:
        "≥95% categorical agreement across semi-quantitative clinical decision zones with <$15/test target COGS.",
      healthEquityImpact:
        "Drives per-test COGS down for Medicaid/HSA and longitudinal subscription affordability.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "FDA 510(k) / De Novo + CLIA Waiver (POC Device)",
      codingAndPricingStrategy:
        "FDA 510(k) + CLIA Waiver dual submission for home/POC deployment.",
      reimbursementBenchmark:
        "HSA/FSA + remote physiologic monitoring and chronic care management bundles.",
      catalyticMilestoneCheck:
        "$150K–$250K: NewCo spinout formation and analytical precision/shelf-life verification.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["Hologic", "LabCorp"],
      strategicRationale:
        "Diagnostics incumbents actively seek low-COGS, CLIA-waived home cartridge platforms to extend lab menus into the home.",
      publicBenchmarks:
        "Built using Stanford Mussallem Center for Biodesign clinical needs-finding methodology.",
    },
    observedEvidence: [
      "Documented 2026 venture-studio diagnostic build led by former Stanford Biodesign Innovation Fellows at Triple Ring Technologies.",
    ],
    analyticalInterpretation: [
      "Solves the unit-economics trap of consumer mail-in blood kits by shifting readout to a low-cost CLIA-waived home device.",
    ],
    explicitUncertainty: [
      "Venture-studio concept stage; specific lead analyte panel and NewCo incorporation timeline are not yet publicly disclosed.",
    ],
  },
  {
    id: "iollo-stanford",
    name: "Iollo",
    hqLocation: "Stanford / Palo Alto, CA",
    entityStatusNote:
      "Incorporated Stanford University metabolomics spinout (commercial/clinical partner stage)",
    indication: "Multi-System Exposome & Aging",
    modality: "At-Home Dried Blood Spot LC-MS/MS Metabolomics",
    biospecimenMatrix: "Capillary Dried Blood Spot (At-Home)",
    institutionalPedigree: {
      institution: "Stanford University Spinout",
      nonDilutiveBacking: "Stanford Ecosystem & Angel-Backed",
      sourceCitation:
        "Iollo clinical hormone & metabolomic testing disclosures (2024–2026)",
    },
    stage: "Pre-Seed / Angel-Backed",
    oneLineWedge:
      "500+ metabolite at-home bloodspot mass spectrometry mapping female hormonal, metabolic & environmental axes.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Targeted/untargeted LC-MS/MS panel quantifying >500 circulating metabolites (steroid hormones, acylcarnitines, amino acids, oxidative stress & microbiome-derived indoles) normalized to dried blood spot hematocrit/volume controls.",
      intendedUse: "Adjunctive Point-of-Care Triage",
      targetCohort:
        "Women navigating perimenopause, PCOS, endometriosis-linked inflammation, or cardiometabolic shifts.",
      procedureReplaced:
        "Fragmented single-analyte hormone blood draws that miss downstream metabolic and inflammatory phenotypes.",
      goldStandardEndpoint:
        "Venous LC-MS/MS reference panels and longitudinal clinical symptom/metabolic outcomes.",
      primaryStatisticalGate:
        "Reproducible dried-blood-spot analytical CV <10% across longitudinal home collections.",
      healthEquityImpact:
        "Reveals systemic metabolic and inflammatory shifts across reproductive transitions without repeated lab visits.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "CLIA LDT First → FDA De Novo / PMA",
      codingAndPricingStrategy:
        "CLIA LDT multi-metabolite mass-spec panel -> HSA/FSA & specialty longevity/women's health clinic reimbursement.",
      reimbursementBenchmark:
        "Replaces $500–$1,500 fragmented endocrine, lipid, and inflammatory lab orders.",
      catalyticMilestoneCheck:
        "$150K–$250K: Prospective longitudinal metabolomic signature validation in perimenopausal/PCOS cohorts.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["LabCorp", "Hologic"],
      strategicRationale:
        "High-throughput mass-spec metabolomics extends traditional reference lab hormone menus into longitudinal multi-system profiling.",
      publicBenchmarks:
        "Spun out of Stanford metabolomics research; adopted in integrative women's health practices.",
    },
    observedEvidence: [
      "Commercializes at-home dried blood spot LC-MS/MS metabolomics covering female hormone evaluation and >500 systemic metabolites.",
    ],
    analyticalInterpretation: [
      "Directly measures the downstream circulating metabolome linking environmental/metabolic stressors to female endocrine health.",
    ],
    explicitUncertainty: [
      "Broad wellness/longevity positioning requires narrow clinical indication lock for traditional medical-policy payer coverage.",
    ],
  },
  {
    id: "trudiagnostic-womens-epigenetics",
    name: "TruDiagnostic (Harvard / Duke Epigenetic Clocks)",
    hqLocation: "Lexington, KY (Harvard / Duke IP Network)",
    entityStatusNote:
      "Incorporated epigenetic testing lab commercializing Harvard/BWH & Duke DNA methylation clocks",
    indication: "Multi-System Exposome & Aging",
    modality: "High-Density DNA Methylation (DNAm) Epigenetic Array",
    biospecimenMatrix: "Capillary Dried Blood Spot (At-Home)",
    institutionalPedigree: {
      institution:
        "Brigham & Women's Hospital / Harvard & Duke IP Collaborations",
      nonDilutiveBacking:
        "80+ Academic Research Partnerships & 50+ Peer-Reviewed Studies",
      sourceCitation:
        "TruDiagnostic / Brigham & Women's Hospital multi-omic aging & Duke DunedinPACE disclosures",
    },
    stage: "Pre-Seed / Angel-Backed",
    oneLineWedge:
      "Bloodspot DNA methylation clocks quantifying female reproductive aging, environmental toxin burden & multi-organ pace of aging.",
    clinicalThesis: {
      biologicalSignalAndControl:
        "Illumina EPIC-scale methylation array (>900K–1M CpG sites) running multi-omic clocks (OMICmAge with Brigham & Women's Hospital; DunedinPACE licensed from Duke) measuring organ-specific aging, immune inflammation, and environmental exposure signatures.",
      intendedUse: "Asymptomatic Screening",
      targetCohort:
        "Women assessing ovarian/reproductive aging trajectories, menopausal transition risk, and environmental/PM2.5 exposure impact.",
      procedureReplaced:
        "Chronological-age-only risk stratification that misses accelerated biological and reproductive aging.",
      goldStandardEndpoint:
        "Longitudinal morbidity, menopause timing, and multi-organ clinical biomarker outcomes across large epidemiological cohorts.",
      primaryStatisticalGate:
        "Intraclass correlation coefficient (ICC) >0.90 test-retest reliability across longitudinal bloodspot collections.",
      healthEquityImpact:
        "Quantifies cumulative environmental and social stressor burden on female biological aging.",
    },
    payerAndRegulatory: {
      regulatoryPathway: "CLIA LDT First → FDA De Novo / PMA",
      codingAndPricingStrategy:
        "CLIA LDT epigenetic array -> clinical research biomarker partnerships & specialty women's longevity/preventive clinics.",
      reimbursementBenchmark:
        "Direct/clinic specialty diagnostic pricing (~$399) with pharma trial biomarker licensing upside.",
      catalyticMilestoneCheck:
        "$200K–$250K: Dedicated female reproductive aging / early menopause epigenetic sub-panel clinical validation.",
    },
    acquirerOverlap: {
      matchedV11Acquirers: ["LabCorp"],
      strategicRationale:
        "Large academic validation base (Harvard/BWH, Duke) positions DNAm clocks as companion biomarkers for reproductive longevity and chronic disease prevention.",
      publicBenchmarks:
        "Co-developed OMICmAge with Brigham and Women's Hospital investigators; licenses Duke's DunedinPACE clock.",
    },
    observedEvidence: [
      "Co-developed multi-omic biological aging clock with Brigham and Women's Hospital investigators and commercializes Duke-developed DunedinPACE methylation algorithms.",
    ],
    analyticalInterpretation: [
      "Captures the exact environmental-to-epigenetic bridge linking chronic exposures (such as PM2.5) to multi-system female disease risk.",
    ],
    explicitUncertainty: [
      "Not an institutional VC-backed pre-seed spinout in the traditional sense; primarily cash-flow/partnership-funded specialty CLIA lab.",
    ],
  },
];
