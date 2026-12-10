"""CLI tests: argument wiring, exit codes, stdout summary."""

from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import logging
import tempfile
import unittest
from pathlib import Path
from types import ModuleType
from unittest import mock

from aact_fakes import FakeConnection, FakeDbError

from lacuna_ct import aact_pipeline
from lacuna_ct.aact_errors import (
    AactConfigError,
    AactConnectionError,
    AactExtractionError,
    AactOutputError,
    AactSchemaError,
    AactValidationError,
)

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "export_from_aact.py"


def load_cli() -> ModuleType:
    spec = importlib.util.spec_from_file_location("export_from_aact_cli", SCRIPT)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class CliTest(unittest.TestCase):
    def setUp(self) -> None:
        self.cli = load_cli()
        root = logging.getLogger()
        self._handlers, self._level = list(root.handlers), root.level
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.out = Path(self._tmp.name) / "aact_training.json"

    def invoke(self, *args: str) -> tuple[int, str]:
        stdout = io.StringIO()
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(io.StringIO()):
            code = self.cli.main(["--out", str(self.out), "--log-level", "ERROR", *args])
        return code, stdout.getvalue()

    def export_with_fake(self, *args: str) -> tuple[int, str]:
        real = aact_pipeline.run_pipeline

        def patched(config: aact_pipeline.PipelineConfig) -> aact_pipeline.PipelineResult:
            return real(
                config, connect=lambda dsn: FakeConnection(), db_errors=(FakeDbError,), as_of_year=2026
            )

        with mock.patch.object(self.cli, "run_pipeline", patched):
            return self.invoke(*args)

    def test_export_prints_summary_and_returns_zero(self) -> None:
        code, stdout = self.export_with_fake()
        self.assertEqual(code, 0)
        summary = json.loads(stdout)
        self.assertEqual(summary["mode"], "export")
        self.assertEqual(summary["record_count"], 160)
        self.assertTrue(self.out.exists())

    def test_flags_reach_the_config(self) -> None:
        captured: list[aact_pipeline.PipelineConfig] = []

        def capture(config: aact_pipeline.PipelineConfig) -> None:
            captured.append(config)
            raise AactConfigError("stop here")

        with mock.patch.object(self.cli, "run_pipeline", capture):
            code, _ = self.invoke(
                "--terminal-only",
                "--interventional-only",
                "--limit",
                "25",
                "--min-studies",
                "500000",
                "--min-labeled",
                "7",
                "--schema",
                "aact",
                "--fail-on-warnings",
                "--dsn",
                "postgresql://localhost/x",
            )
        self.assertEqual(code, 2)
        config = captured[0]
        self.assertEqual(config.filters.to_dict(), {"terminal_only": True, "interventional_only": True, "limit": 25})
        self.assertEqual((config.min_studies, config.thresholds.min_labeled), (500_000, 7))
        self.assertEqual((config.schema, config.fail_on_warnings), ("aact", True))
        self.assertEqual(config.dsn, "postgresql://localhost/x")

    def test_each_error_maps_to_its_exit_code(self) -> None:
        expected = {
            AactConfigError: 2,
            AactConnectionError: 3,
            AactSchemaError: 4,
            AactExtractionError: 5,
            AactValidationError: 6,
            AactOutputError: 7,
        }
        for error, code in expected.items():
            with self.subTest(error=error.__name__):
                with mock.patch.object(self.cli, "run_pipeline", side_effect=error("x")):
                    self.assertEqual(self.invoke()[0], code)

    def test_negative_min_labeled_is_a_config_error(self) -> None:
        code, stdout = self.invoke("--min-labeled", "-1")
        self.assertEqual(code, 2)
        self.assertEqual(stdout, "")

    def test_validate_only_round_trip(self) -> None:
        self.assertEqual(self.export_with_fake()[0], 0)
        code, stdout = self.invoke("--validate-only")
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(stdout)["mode"], "validate-only")

    def test_validate_only_without_snapshot_fails(self) -> None:
        code, stdout = self.invoke("--validate-only")
        self.assertEqual(code, 7)
        self.assertEqual(stdout, "")

    def test_log_file_is_written(self) -> None:
        log_file = Path(self._tmp.name) / "logs" / "aact.log"
        stdout = io.StringIO()
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(io.StringIO()):
            code = self.cli.main(["--out", str(self.out), "--validate-only", "--log-file", str(log_file)])
        self.assertEqual(code, 7)
        self.assertIn("aact.pipeline.failed", log_file.read_text(encoding="utf-8"))

    def tearDown(self) -> None:
        root = logging.getLogger()
        for handler in list(root.handlers):
            if handler not in self._handlers:
                handler.close()
                root.removeHandler(handler)
        for handler in self._handlers:
            if handler not in root.handlers:
                root.addHandler(handler)
        root.setLevel(self._level)


if __name__ == "__main__":
    unittest.main()
