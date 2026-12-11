"""Shadow-log integrity check exits 1 when a line is edited."""

from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from lacuna_ct.shadow_log import append_record, make_record

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "check_shadow_integrity.py"


def run_check(path: Path) -> int:
    completed = subprocess.run(
        [sys.executable, str(SCRIPT), "--log", str(path)],
        check=False,
        capture_output=True,
        text=True,
    )
    return completed.returncode


def record() -> dict:
    return make_record(
        nct_id="NCT00000001",
        model_id="completion-proxy-v4",
        model_version="4.0.0-logreg-pit",
        artifact_sha256="a" * 64,
        probability_completed=0.5,
        rank_bucket="below_top_20pct",
        source="unit-test",
        reviewer_decision="no_review",
    )


class ShadowIntegrityTest(unittest.TestCase):
    def test_clean_log_exits_zero(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "shadow.jsonl"
            append_record(path, record())
            self.assertEqual(run_check(path), 0)

    def test_tampered_log_exits_one(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "shadow.jsonl"
            append_record(path, record())
            raw = path.read_bytes()
            path.write_bytes(raw.replace(b"no_review", b"reviewxxx"))
            self.assertEqual(run_check(path), 1)


if __name__ == "__main__":
    unittest.main()
