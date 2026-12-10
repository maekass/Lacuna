"""Validation tests: every check has a passing and a failing case."""

from __future__ import annotations

import unittest
from dataclasses import replace
from typing import Any

from aact_fakes import make_row, make_rows

from lacuna_ct.aact_errors import AactConfigError
from lacuna_ct.aact_extract import ExtractFilters, row_to_record
from lacuna_ct.aact_validate import (
    ValidationReport,
    ValidationThresholds,
    validate_records,
)
from lacuna_ct.fetch_training_data import TrialRecord

AS_OF = 2026


def _records(count: int = 160) -> list[TrialRecord]:
    return [row_to_record(row) for row in make_rows(count)]


def _validate(records: list[TrialRecord], **kwargs: Any) -> ValidationReport:
    return validate_records(records, as_of_year=AS_OF, **kwargs)


def _failed(report: ValidationReport) -> dict[str, str]:
    return {c.name: c.severity for c in report.checks if not c.passed}


class ValidateRecordsTest(unittest.TestCase):
    def test_clean_cohort_passes_every_check(self) -> None:
        report = _validate(_records())
        self.assertEqual(_failed(report), {})
        self.assertTrue(report.passed)
        self.assertEqual(report.summary["record_count"], 160)
        self.assertGreater(report.summary["completed"], 0)
        self.assertGreater(report.summary["stopped"], 0)
        self.assertEqual(report.to_dict()["error_count"], 0)

    def test_empty_snapshot_is_blocked(self) -> None:
        report = _validate([])
        self.assertFalse(report.passed)
        self.assertEqual(_failed(report)["non_empty"], "error")
        self.assertIsNone(report.summary["start_year_min"])

    def test_duplicate_ids_block(self) -> None:
        records = _records()
        records.append(records[0])
        self.assertEqual(_failed(_validate(records))["unique_nct_ids"], "error")

    def test_malformed_id_blocks(self) -> None:
        records = _records()
        records[0] = replace(records[0], nct_id="NCT123")
        self.assertEqual(_failed(_validate(records))["nct_id_format"], "error")

    def test_rare_unknown_status_warns_but_common_one_blocks(self) -> None:
        records = _records()
        records[0] = row_to_record(make_row(1, status="Paused by sponsor"))
        rare = _validate(records)
        self.assertEqual(_failed(rare)["status_vocabulary"], "warning")
        self.assertTrue(rare.passed)

        for i in range(1, 21):
            records[i] = row_to_record(make_row(i + 1, status="Paused by sponsor"))
        common = _validate(records)
        self.assertEqual(_failed(common)["status_vocabulary"], "error")
        self.assertFalse(common.passed)

    def test_unknown_phase_is_flagged(self) -> None:
        records = _records()
        records[0] = replace(records[0], phase="PHASE9")
        self.assertEqual(_failed(_validate(records))["phase_vocabulary"], "warning")

    def test_label_drift_blocks(self) -> None:
        records = _records()
        records[0] = replace(records[0], label_completed=0)
        self.assertEqual(_failed(_validate(records))["label_consistency"], "error")

    def test_negative_enrollment_blocks(self) -> None:
        records = _records()
        records[0] = replace(records[0], enrollment=-1)
        self.assertEqual(_failed(_validate(records))["enrollment_non_negative"], "error")

    def test_negative_min_labeled_is_rejected(self) -> None:
        with self.assertRaises(AactConfigError):
            ValidationThresholds(min_labeled=-1)

    def test_too_few_labeled_rows_block(self) -> None:
        report = _validate(_records(40))
        self.assertEqual(_failed(report)["completion_label_volume"], "error")
        relaxed = _validate(_records(40), thresholds=ValidationThresholds(min_labeled=10))
        self.assertNotIn("completion_label_volume", _failed(relaxed))

    def test_single_outcome_class_blocks(self) -> None:
        records = [row_to_record(make_row(i)) for i in range(1, 151)]
        self.assertEqual(_failed(_validate(records))["both_outcome_classes"], "error")

    def test_filter_contracts_are_enforced(self) -> None:
        records = _records()
        report = _validate(
            records, filters=ExtractFilters(terminal_only=True, interventional_only=True)
        )
        self.assertEqual(_failed(report)["terminal_only_respected"], "error")
        self.assertNotIn("interventional_only_respected", _failed(report))

        records[0] = replace(records[0], study_type="OBSERVATIONAL")
        report = _validate(records, filters=ExtractFilters(interventional_only=True))
        self.assertEqual(_failed(report)["interventional_only_respected"], "error")

    def test_filter_checks_absent_without_filters(self) -> None:
        names = {c.name for c in _validate(_records()).checks}
        self.assertNotIn("terminal_only_respected", names)
        self.assertNotIn("interventional_only_respected", names)

    def test_start_year_problems_warn(self) -> None:
        records = _records()
        records[0] = replace(records[0], start_year=1850)
        self.assertEqual(_failed(_validate(records))["start_year_range"], "warning")

        records = [replace(r, start_year=None) if i % 3 == 0 else r for i, r in enumerate(_records())]
        report = _validate(records)
        self.assertEqual(_failed(report)["start_year_coverage_labeled"], "warning")
        self.assertTrue(report.passed)

    def test_broken_joins_warn(self) -> None:
        base = _records()
        cases = {
            "title_present": [replace(r, title=" ") for r in base],
            "condition_present": [replace(r, condition="") for r in base],
            "sponsor_known": [replace(r, sponsor="Unknown") for r in base],
            "wh_label_varies": [replace(r, label_wh=0) for r in base],
        }
        for name, records in cases.items():
            with self.subTest(check=name):
                self.assertEqual(_failed(_validate(records))[name], "warning")

    def test_as_of_year_defaults_to_now(self) -> None:
        self.assertTrue(validate_records(_records()).passed)


if __name__ == "__main__":
    unittest.main()
