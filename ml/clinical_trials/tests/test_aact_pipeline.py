"""End-to-end pipeline tests against an in-memory connection. No database required."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from typing import Any

from aact_fakes import FakeConnection, FakeDbError, full_columns, make_row, make_rows

from lacuna_ct.aact_errors import (
    AactConfigError,
    AactExtractionError,
    AactOutputError,
    AactSchemaError,
    AactValidationError,
)
from lacuna_ct.aact_extract import AACT_SOURCE, ExtractFilters
from lacuna_ct.aact_pipeline import (
    CURSOR_NAME,
    PipelineConfig,
    run_pipeline,
    validate_snapshot,
    validation_report_path,
)
from lacuna_ct.fetch_training_data import (
    cache_metadata_path,
    load_cache_metadata,
    load_cached_records,
    verify_cache_metadata,
)

AS_OF = 2026
DSN = "postgresql://user:s3cret@localhost:5432/aact"


class PipelineTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.out = Path(self._tmp.name) / "aact_training.json"

    def config(self, **overrides: Any) -> PipelineConfig:
        values: dict[str, Any] = {"dsn": DSN, "out_path": self.out, "progress_every": 50}
        values.update(overrides)
        return PipelineConfig(**values)

    def run_with(self, connection: FakeConnection, **overrides: Any) -> Any:
        return run_pipeline(
            self.config(**overrides),
            connect=lambda dsn: connection,
            db_errors=(FakeDbError,),
            as_of_year=AS_OF,
        )


class HappyPathTest(PipelineTestCase):
    def test_writes_snapshot_sidecar_and_report(self) -> None:
        connection = FakeConnection()
        with self.assertLogs("lacuna_ct.aact", level="INFO") as logs:
            result = self.run_with(connection)

        self.assertEqual(result.record_count, 160)
        self.assertTrue(result.validation.passed)
        self.assertEqual(result.stats.rows_read, 160)
        for path in (result.snapshot_path, result.metadata_path, result.report_path):
            self.assertTrue(path.exists(), path)
        self.assertEqual(result.metadata_path, cache_metadata_path(self.out))
        self.assertFalse(self.out.with_name(self.out.name + ".tmp").exists())

        records = load_cached_records(self.out)
        metadata = verify_cache_metadata(records, self.out)
        self.assertEqual(metadata["source"], AACT_SOURCE)
        self.assertEqual(metadata["record_count"], 160)
        self.assertEqual(metadata["details"]["extract_stats"]["records"], 160)

        report = json.loads(result.report_path.read_text(encoding="utf-8"))
        self.assertTrue(report["validation"]["passed"])
        self.assertTrue(report["schema_check"]["ok"])
        self.assertEqual(report["target"], "postgresql://localhost:5432/aact")

        joined = "\n".join(logs.output)
        self.assertIn("aact.pipeline.start", joined)
        self.assertIn("aact.schema.ok", joined)
        self.assertIn("aact.extract.progress", joined)
        self.assertIn("aact.pipeline.done", joined)
        self.assertNotIn("s3cret", joined)
        self.assertNotIn("s3cret", result.report_path.read_text(encoding="utf-8"))

    def test_session_is_read_only_streamed_and_closed(self) -> None:
        connection = FakeConnection()
        self.run_with(connection, batch_size=250)
        self.assertIs(connection.readonly, True)
        self.assertTrue(connection.closed)
        export_cursor = connection.cursors[-1]
        self.assertEqual(export_cursor.name, CURSOR_NAME)
        self.assertEqual(export_cursor.itersize, 250)
        self.assertTrue(all(cursor.closed for cursor in connection.cursors))

    def test_filters_reach_sql_and_sidecar(self) -> None:
        rows = [r for r in make_rows() if r[3] != "Active, not recruiting"]
        connection = FakeConnection(rows=rows)
        filters = ExtractFilters(terminal_only=True, interventional_only=True)
        self.run_with(connection, filters=filters)
        _, params = connection.executed[-1]
        self.assertEqual(params[1], "INTERVENTIONAL")  # type: ignore[index]
        details = load_cache_metadata(self.out)["details"]
        self.assertTrue(details["terminal_only"])
        self.assertTrue(details["interventional_only"])

    def test_warnings_do_not_block_by_default(self) -> None:
        rows = make_rows()
        rows[0] = make_row(1, status="Paused by sponsor")
        with self.assertLogs("lacuna_ct.aact", level="WARNING") as logs:
            result = self.run_with(FakeConnection(rows=rows))
        self.assertEqual([c.name for c in result.validation.warnings], ["status_vocabulary"])
        self.assertIn("aact.validate.warning check=status_vocabulary", "\n".join(logs.output))
        self.assertTrue(self.out.exists())


class FailClosedTest(PipelineTestCase):
    def assert_nothing_written(self) -> None:
        self.assertFalse(self.out.exists())
        self.assertFalse(cache_metadata_path(self.out).exists())

    def test_schema_failure_stops_before_export(self) -> None:
        columns = [c for c in full_columns() if c[:2] != ("studies", "overall_status")]
        connection = FakeConnection(columns=columns)
        with self.assertRaises(AactSchemaError) as caught:
            self.run_with(connection)
        self.assertIn("studies.overall_status", str(caught.exception))
        self.assertTrue(connection.closed)
        self.assertFalse(any('FROM "ctgov".studies st' in q for q, _ in connection.executed))
        self.assert_nothing_written()
        report = json.loads(validation_report_path(self.out).read_text(encoding="utf-8"))
        self.assertFalse(report["schema_check"]["ok"])
        self.assertIsNone(report["validation"])
        self.assertIn("studies.overall_status", report["error"])

    def test_partial_load_is_a_schema_failure(self) -> None:
        with self.assertRaises(AactSchemaError):
            self.run_with(FakeConnection(), min_studies=500_000)
        self.assert_nothing_written()

    def test_validation_failure_writes_report_only(self) -> None:
        rows = [make_row(i) for i in range(1, 151)]  # single outcome class
        with self.assertLogs("lacuna_ct.aact", level="ERROR"), self.assertRaises(
            AactValidationError
        ) as caught:
            self.run_with(FakeConnection(rows=rows))
        self.assertIn("both_outcome_classes", str(caught.exception))
        self.assert_nothing_written()
        report = json.loads(validation_report_path(self.out).read_text(encoding="utf-8"))
        self.assertFalse(report["validation"]["passed"])

    def test_empty_result_is_a_validation_failure(self) -> None:
        with self.assertLogs("lacuna_ct.aact", level="ERROR"), self.assertRaises(AactValidationError):
            self.run_with(FakeConnection(rows=[], studies_count=10))
        self.assert_nothing_written()

    def test_fail_on_warnings_blocks(self) -> None:
        rows = make_rows()
        rows[0] = make_row(1, status="Paused by sponsor")
        with self.assertLogs("lacuna_ct.aact", level="WARNING"), self.assertRaises(
            AactValidationError
        ):
            self.run_with(FakeConnection(rows=rows), fail_on_warnings=True)
        self.assert_nothing_written()

    def test_driver_error_is_wrapped_and_connection_closed(self) -> None:
        connection = FakeConnection(fail_on='FROM "ctgov".studies st')
        with self.assertRaises(AactExtractionError) as caught:
            self.run_with(connection)
        self.assertIsInstance(caught.exception.__cause__, FakeDbError)
        self.assertIn("FakeDbError", str(caught.exception))
        self.assertNotIn("simulated driver failure", str(caught.exception))
        report = json.loads(validation_report_path(self.out).read_text(encoding="utf-8"))
        self.assertEqual(report["error"], "FakeDbError")
        self.assertIsNone(report["validation"])
        self.assertTrue(connection.closed)
        self.assert_nothing_written()

    def test_bad_row_is_an_extraction_error(self) -> None:
        rows = make_rows()
        rows[5] = make_row(6, enrollment="many")
        connection = FakeConnection(rows=rows)
        with self.assertRaises(AactExtractionError):
            self.run_with(connection)
        self.assertTrue(connection.closed)
        self.assert_nothing_written()

    def test_config_is_checked_before_connecting(self) -> None:
        def never(dsn: str) -> FakeConnection:
            raise AssertionError("connect must not be called")

        bad_configs = [
            self.config(out_path=self.out.with_name("cached_training.json")),
            self.config(out_path=self.out.with_name("training_seed.json")),
            self.config(out_path=self.out.parent / "src" / "data" / "ml" / "snapshot.json"),
            self.config(
                out_path=self.out.parent
                / "services"
                / "python-api"
                / "model_registry"
                / "model.json"
            ),
            self.config(out_path=self.out.with_suffix(".csv")),
            self.config(dsn="  "),
            self.config(batch_size=0),
            self.config(progress_every=0),
        ]
        for config in bad_configs:
            with self.subTest(config=config), self.assertRaises(AactConfigError):
                run_pipeline(config, connect=never)

    def test_existing_snapshot_survives_a_failed_run(self) -> None:
        self.run_with(FakeConnection())
        before = self.out.read_bytes()
        with self.assertLogs("lacuna_ct.aact", level="ERROR"), self.assertRaises(AactValidationError):
            self.run_with(FakeConnection(rows=[make_row(i) for i in range(1, 151)]))
        self.assertEqual(self.out.read_bytes(), before)

    def test_publish_failure_restores_the_previous_pair(self) -> None:
        from lacuna_ct.fetch_training_data import verify_cache_metadata as real_verify

        self.run_with(FakeConnection())
        snapshot = self.out.read_bytes()
        sidecar = cache_metadata_path(self.out)
        metadata = sidecar.read_bytes()

        def fail_final(records: Any, path: Path) -> Any:
            if path == self.out:
                raise ValueError("forced provenance failure")
            return real_verify(records, path)

        with mock.patch("lacuna_ct.aact_pipeline.verify_cache_metadata", side_effect=fail_final):
            with self.assertRaises(AactOutputError) as caught:
                self.run_with(FakeConnection())
        self.assertIn("provenance", str(caught.exception))
        self.assertEqual(self.out.read_bytes(), snapshot)
        self.assertEqual(sidecar.read_bytes(), metadata)
        self.assertFalse(self.out.with_name(self.out.name + ".tmp").exists())
        self.assertFalse(self.out.with_name(self.out.name + ".bak").exists())
        self.assertFalse(sidecar.with_name(sidecar.name + ".bak").exists())

    def test_metadata_failure_on_first_run_leaves_no_snapshot(self) -> None:
        with mock.patch(
            "lacuna_ct.aact_pipeline.write_cache_metadata", side_effect=OSError("disk full")
        ), self.assertRaises(AactOutputError):
            self.run_with(FakeConnection())
        self.assert_nothing_written()
        self.assertFalse(self.out.with_name(self.out.name + ".tmp").exists())


class ValidateSnapshotTest(PipelineTestCase):
    def test_round_trip(self) -> None:
        self.run_with(FakeConnection())
        validation_report_path(self.out).unlink()
        report = validate_snapshot(self.out, as_of_year=AS_OF)
        self.assertTrue(report.passed)
        self.assertTrue(validation_report_path(self.out).exists())

    def test_filters_are_read_from_the_sidecar(self) -> None:
        rows = [r for r in make_rows() if r[3] != "Active, not recruiting"]
        self.run_with(FakeConnection(rows=rows), filters=ExtractFilters(terminal_only=True))
        names = {c.name for c in validate_snapshot(self.out, as_of_year=AS_OF).checks}
        self.assertIn("terminal_only_respected", names)

    def test_tampered_snapshot_is_rejected(self) -> None:
        self.run_with(FakeConnection())
        self.out.write_text(self.out.read_text(encoding="utf-8").replace("Study 1", "Study X", 1))
        with self.assertRaises(AactOutputError):
            validate_snapshot(self.out, as_of_year=AS_OF)

    def test_missing_snapshot_is_rejected(self) -> None:
        with self.assertRaises(AactOutputError):
            validate_snapshot(self.out, as_of_year=AS_OF)

    def test_other_sources_are_rejected(self) -> None:
        self.run_with(FakeConnection())
        sidecar = cache_metadata_path(self.out)
        payload = json.loads(sidecar.read_text(encoding="utf-8"))
        payload["source"] = "clinicaltrials_gov_api_v2"
        sidecar.write_text(json.dumps(payload), encoding="utf-8")
        with self.assertRaises(AactConfigError):
            validate_snapshot(self.out, as_of_year=AS_OF)


if __name__ == "__main__":
    unittest.main()
