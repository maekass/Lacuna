-- Shared Bright Data acquisition ledger, cache and evidence records.
-- Timestamps are epoch milliseconds. Rows in the ledgers are append-only.

CREATE TABLE IF NOT EXISTS acq_control (
  id TEXT PRIMARY KEY CHECK (id = 'shared'),
  lock_version BIGINT NOT NULL DEFAULT 0,
  killed BOOLEAN NOT NULL DEFAULT FALSE,
  kill_reason TEXT,
  failures INTEGER NOT NULL DEFAULT 0 CHECK (failures >= 0),
  circuit_open_until BIGINT NOT NULL DEFAULT 0,
  ledger_seq BIGINT NOT NULL DEFAULT 0,
  ledger_hash TEXT NOT NULL DEFAULT '0000000000000000000000000000000000000000000000000000000000000000'
);

INSERT INTO acq_control (id) VALUES ('shared') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS acq_reservations (
  id TEXT PRIMARY KEY,
  at_ms BIGINT NOT NULL,
  day_key TEXT NOT NULL,
  month_key TEXT NOT NULL,
  cache_key TEXT NOT NULL,
  credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 5),
  settled_ms BIGINT,
  ok BOOLEAN
);

CREATE INDEX IF NOT EXISTS acq_reservations_day_idx ON acq_reservations (day_key);
CREATE INDEX IF NOT EXISTS acq_reservations_month_idx ON acq_reservations (month_key);
CREATE INDEX IF NOT EXISTS acq_reservations_at_idx ON acq_reservations (at_ms);

CREATE TABLE IF NOT EXISTS acq_ledger (
  seq BIGINT PRIMARY KEY,
  kind TEXT NOT NULL,
  at_ms BIGINT NOT NULL,
  event_key TEXT NOT NULL,
  credits INTEGER NOT NULL DEFAULT 0 CHECK (credits >= 0),
  detail TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE
);

CREATE INDEX IF NOT EXISTS acq_ledger_at_idx ON acq_ledger (at_ms);
CREATE INDEX IF NOT EXISTS acq_ledger_kind_idx ON acq_ledger (kind, seq);

CREATE TABLE IF NOT EXISTS acq_cache (
  cache_key TEXT PRIMARY KEY,
  record_id TEXT NOT NULL,
  content TEXT NOT NULL,
  stored_ms BIGINT NOT NULL,
  expires_ms BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS acq_leases (
  cache_key TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  until_ms BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS acq_evidence (
  id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  written_ms BIGINT NOT NULL,
  expires_ms BIGINT NOT NULL,
  latest BOOLEAN NOT NULL DEFAULT TRUE,
  head_id TEXT UNIQUE,
  source_key TEXT NOT NULL,
  record TEXT NOT NULL,
  content TEXT,
  PRIMARY KEY (id, version)
);

CREATE INDEX IF NOT EXISTS acq_evidence_latest_idx ON acq_evidence (latest, expires_ms);
CREATE INDEX IF NOT EXISTS acq_evidence_source_idx ON acq_evidence (source_key, latest);

CREATE TABLE IF NOT EXISTS acq_learning (
  version INTEGER PRIMARY KEY CHECK (version > 0),
  record TEXT NOT NULL
);

-- append-only guard
CREATE OR REPLACE FUNCTION acq_reject_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'acquisition ledger rows are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER acq_ledger_append_only BEFORE UPDATE OR DELETE ON acq_ledger
  FOR EACH ROW EXECUTE FUNCTION acq_reject_mutation();
CREATE TRIGGER acq_evidence_no_delete BEFORE DELETE ON acq_evidence
  FOR EACH ROW EXECUTE FUNCTION acq_reject_mutation();

-- A revision may only be marked as superseded.
CREATE OR REPLACE FUNCTION acq_supersede_evidence() RETURNS trigger AS $$
BEGIN
  IF NOT OLD.latest OR NEW.latest OR NEW.id <> OLD.id OR NEW.version <> OLD.version
     OR NEW.record <> OLD.record OR NEW.content IS DISTINCT FROM OLD.content
     OR NEW.written_ms <> OLD.written_ms OR NEW.expires_ms <> OLD.expires_ms
     OR NEW.source_key <> OLD.source_key OR NEW.head_id IS NOT NULL THEN
    RAISE EXCEPTION 'acquisition evidence rows are append-only';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER acq_evidence_supersede BEFORE UPDATE ON acq_evidence
  FOR EACH ROW EXECUTE FUNCTION acq_supersede_evidence();
CREATE OR REPLACE FUNCTION acq_append_evidence() RETURNS trigger AS $$
BEGIN
  IF NOT NEW.latest OR NEW.head_id IS DISTINCT FROM NEW.id
     OR EXISTS (SELECT 1 FROM acq_evidence e WHERE e.id = NEW.id AND e.version >= NEW.version) THEN
    RAISE EXCEPTION 'acquisition evidence rows must extend history';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER acq_evidence_append BEFORE INSERT ON acq_evidence
  FOR EACH ROW EXECUTE FUNCTION acq_append_evidence();

CREATE TRIGGER acq_learning_append_only BEFORE UPDATE OR DELETE ON acq_learning
  FOR EACH ROW EXECUTE FUNCTION acq_reject_mutation();
CREATE TRIGGER acq_reservations_no_delete BEFORE DELETE ON acq_reservations
  FOR EACH ROW EXECUTE FUNCTION acq_reject_mutation();

CREATE OR REPLACE FUNCTION acq_settle_once() RETURNS trigger AS $$
BEGIN
  IF OLD.settled_ms IS NOT NULL OR NEW.settled_ms IS NULL OR NEW.ok IS NULL OR NEW.credits <> OLD.credits OR NEW.at_ms <> OLD.at_ms
     OR NEW.day_key <> OLD.day_key OR NEW.month_key <> OLD.month_key
     OR NEW.id <> OLD.id OR NEW.cache_key <> OLD.cache_key THEN
    RAISE EXCEPTION 'acquisition reservations can only be settled once';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER acq_reservations_settle_once BEFORE UPDATE ON acq_reservations
  FOR EACH ROW EXECUTE FUNCTION acq_settle_once();

CREATE TRIGGER acq_ledger_no_truncate BEFORE TRUNCATE ON acq_ledger
  FOR EACH STATEMENT EXECUTE FUNCTION acq_reject_mutation();
CREATE TRIGGER acq_reservations_no_truncate BEFORE TRUNCATE ON acq_reservations
  FOR EACH STATEMENT EXECUTE FUNCTION acq_reject_mutation();
CREATE TRIGGER acq_evidence_no_truncate BEFORE TRUNCATE ON acq_evidence
  FOR EACH STATEMENT EXECUTE FUNCTION acq_reject_mutation();
CREATE TRIGGER acq_learning_no_truncate BEFORE TRUNCATE ON acq_learning
  FOR EACH STATEMENT EXECUTE FUNCTION acq_reject_mutation();
CREATE TRIGGER acq_control_no_delete BEFORE DELETE ON acq_control
  FOR EACH ROW EXECUTE FUNCTION acq_reject_mutation();
CREATE TRIGGER acq_control_no_truncate BEFORE TRUNCATE ON acq_control
  FOR EACH STATEMENT EXECUTE FUNCTION acq_reject_mutation();
