# Informatics: FHIR to i2b2-style cohort counts

Loads FHIR R4 resources (Patient, Encounter, Condition, Procedure,
ExplanationOfBenefit) into an i2b2-style star schema in DuckDB and answers
aggregate-only cohort questions.

## What this is and is not

- It reimplements the published i2b2 CRC data model. It is not the i2b2 software
  and is not affiliated with or endorsed by i2b2, Harvard Catalyst, Harvard
  Medical School, SHRINE or PIC-SURE.
- Query semantics follow i2b2 panels: OR inside a panel, AND across panels,
  optional exclusion panels.
- Results are counts only. Counts of 1 to 10 are suppressed. Row-level requests
  are rejected.
- Input must be labeled `synthetic`, or `public_deidentified_opt_in` for an
  explicitly approved public de-identified set. Anything else is refused. No
  PHI.
- Concept names store code numbers only. No AMA CPT descriptors (see
  `docs/REIMBURSEMENT_CPT_LICENSING.md`).
- Dollar amounts in `synthetic.py` are invented placeholders, not payer rates.

## Run

```bash
pip install -r ml/informatics/requirements.txt
python -m pytest -q ml/informatics/tests
```

## GDC open data

`gdc.py` loads open-tier GDC TSVs into the same store. It does not replace the
FHIR loader. `i2b2.py` and `cohort.py` are unchanged.

What loads:

- One clinical TSV per call to `load_gdc`. The case-level file creates patients.
  Follow-up and treatment files are repeating rows on patients already loaded.
  Categorical values become `GDC:<field>:<value-slug>`. Numeric and day-interval
  columns become `GDC:<field>` with `nval_num` and units. `start_date` and
  `birth_year` stay null: open files give day intervals, not calendar dates.
- An open masked mutation file via `load_gene_flags`: one fact per patient and
  gene (`GDCMUT:<gene>`), plus a `GDCMUT:_assayed` marker for every case id that
  has open mutation data. That marker is the only denominator for a mutation
  rate.

A value slug is lower-cased, and every run of other characters becomes `_`, so
`Not Reported` and `not reported` are one code. Values that differ only by case
merge. The same file and release cannot be loaded twice. A contract violation
rolls the load back and leaves all three tables unchanged.

Suppression: never display a raw count from this data. Display goes through
`cohort.count`, which reports 1 to 10 as suppressed. `raw_count` is for tests
only.

GDC conditions for anything published from a real open file:

- Use the open tier only. Controlled files need dbGaP authorization for study
  phs000748 and are out of scope.
- Do not attempt to identify participants.
- Acknowledge the CoMMpass dataset and the NCI Genomic Data Commons
  (https://gdc.cancer.gov/).
- Do not use, scrape, export, or screenshot CoMMpass Explorer or MMRF Virtual
  Lab.
- Do not describe MMRF, the Myeloma Investment Fund, or Kathy Giusti as a
  partner, endorser, or data provider. This is independent analysis of public
  sources.

Data-class decision: not made. The store reserves `public_deidentified_opt_in`
for an explicitly approved public de-identified set. Mae has not approved GDC
open data under that class and has not asked for a new class. Until this section
records that decision, load only with `data_class="synthetic"` rows written in
tests. Do not commit a GDC download. Column specs, the missing-value marker, the
995-case count, the assayed-case list, and the sample-to-case function stay
unverified until those files are inspected. `expected_patients=995` is not the
default.

Known limits:

- A mutation rate is flags divided by `GDCMUT:_assayed`, never by all patients.
  A patient without the marker is unknown, not wild type.
- Mutation flags pool every sample of a patient, so baseline and relapse are not
  separated.
- Numeric facts on repeating files are one per record. An average over them is a
  per-record mean. Aggregate per patient first.
- Day intervals share the unit `d` but not an anchor. Age counts from birth;
  other fields count from a different index date.
- Days to last follow-up is not survival time. It ignores censoring.
- The GDC CoMMpass page, read 8 December 2026, says data from 995 patients are
  available and describes the study as around 1,000 newly diagnosed patients
  tracked every 6 months for 8 years
  (https://gdc.cancer.gov/about-gdc/contributed-genomic-data-cancer-research/foundation-medicine/multiple-myeloma-research-foundation-mmrf).
  The project page lists 995 cases
  (https://portal.gdc.cancer.gov/projects/MMRF-COMMPASS). Use 995 as
  `expected_patients` only after a download matches it. This adapter has not
  loaded that file. The page does not state a separate enrolled total, so none
  is recorded here.
- Open files on that page include clinical and biospecimen TSVs, masked somatic
  mutation MAFs, and RNA-seq gene expression. This adapter does not load gene
  expression. Controlled reads and unmasked mutation files stay behind dbGaP
  study phs000748.
- The adapter uses `Store._pnum`, `_concept`, and `_fact`. A public
  `add_patient` on `Store` would be cleaner. That is a follow-up, not part of
  this loader.

## Example query

```json
{
  "expectedResultType": "COUNT",
  "panels": [
    { "concepts": ["ICD10CM:N80.0", "ICD10CM:N80.3"] },
    { "concepts": ["CPT:58662"] }
  ]
}
```
