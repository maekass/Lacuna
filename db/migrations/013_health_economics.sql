-- Health-economic evidence registry and research cases.
-- The app reads src/lib/healthEconomics/catalog.ts in static mode.
-- This table set is the Postgres shape for a later db adapter.
-- It does not alter companies, acquirers, or acquisitions.

CREATE TABLE IF NOT EXISTS he_model_templates (
  id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  structure TEXT NOT NULL CHECK (structure IN (
    'undeclared',
    'single_year_count',
    'linear_diagnosis_cascade',
    'decision_tree',
    'markov_cohort',
    'partitioned_survival'
  )),
  label TEXT NOT NULL,
  applicability_rule TEXT NOT NULL,
  cycle_length_required BOOLEAN NOT NULL,
  document JSONB NOT NULL,
  PRIMARY KEY (id, version)
);

CREATE TABLE IF NOT EXISTS he_observations (
  id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  status TEXT NOT NULL CHECK (status IN (
    'sourced_empirical',
    'derived',
    'analyst_assumption',
    'synthetic_fixture',
    'missing'
  )),
  source_role TEXT,
  description TEXT NOT NULL,
  document JSONB NOT NULL,
  PRIMARY KEY (id, version)
);

CREATE TABLE IF NOT EXISTS he_parameters (
  id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  status TEXT NOT NULL CHECK (status IN (
    'sourced_empirical',
    'derived',
    'analyst_assumption',
    'synthetic_fixture',
    'missing'
  )),
  family TEXT NOT NULL,
  quantity TEXT NOT NULL,
  document JSONB NOT NULL,
  PRIMARY KEY (id, version)
);

CREATE TABLE IF NOT EXISTS he_parameter_observations (
  parameter_id TEXT NOT NULL,
  parameter_version INTEGER NOT NULL,
  observation_id TEXT NOT NULL,
  observation_version INTEGER NOT NULL,
  PRIMARY KEY (
    parameter_id,
    parameter_version,
    observation_id,
    observation_version
  ),
  FOREIGN KEY (parameter_id, parameter_version)
    REFERENCES he_parameters (id, version),
  FOREIGN KEY (observation_id, observation_version)
    REFERENCES he_observations (id, version)
);

CREATE TABLE IF NOT EXISTS he_transportability (
  id TEXT PRIMARY KEY,
  parameter_id TEXT NOT NULL,
  parameter_version INTEGER NOT NULL,
  dimension TEXT NOT NULL CHECK (dimension IN (
    'population',
    'condition',
    'severity',
    'subtype',
    'geography',
    'payer',
    'period',
    'intervention',
    'comparator',
    'outcome',
    'price_year',
    'currency'
  )),
  decision TEXT NOT NULL CHECK (decision IN (
    'applicable',
    'uncertain',
    'not_applicable'
  )),
  assumption TEXT NOT NULL,
  document JSONB NOT NULL,
  FOREIGN KEY (parameter_id, parameter_version)
    REFERENCES he_parameters (id, version)
);

CREATE TABLE IF NOT EXISTS he_research_cases (
  id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  analysis_type TEXT NOT NULL CHECK (analysis_type IN (
    'burden',
    'budget_impact',
    'cost_effectiveness',
    'cost_consequence'
  )),
  review_status TEXT NOT NULL CHECK (review_status IN (
    'draft',
    'in_review',
    'reviewed',
    'rejected'
  )),
  model_template_id TEXT NOT NULL,
  model_template_version INTEGER NOT NULL,
  evidence_cutoff DATE NOT NULL,
  document JSONB NOT NULL,
  PRIMARY KEY (id, version),
  FOREIGN KEY (model_template_id, model_template_version)
    REFERENCES he_model_templates (id, version)
);

CREATE TABLE IF NOT EXISTS he_case_parameters (
  case_id TEXT NOT NULL,
  case_version INTEGER NOT NULL,
  parameter_id TEXT NOT NULL,
  parameter_version INTEGER NOT NULL,
  PRIMARY KEY (case_id, case_version, parameter_id, parameter_version),
  FOREIGN KEY (case_id, case_version)
    REFERENCES he_research_cases (id, version),
  FOREIGN KEY (parameter_id, parameter_version)
    REFERENCES he_parameters (id, version)
);
