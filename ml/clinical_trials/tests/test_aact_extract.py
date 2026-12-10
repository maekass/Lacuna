"""Extraction tests: normalisers, SQL builder, row conversion. No database required."""

from __future__ import annotations

import unittest

from aact_fakes import make_row

from lacuna_ct.aact_errors import AactConfigError, AactExtractionError
from lacuna_ct.aact_extract import (
    UNMATCHED_SOURCE_QUERY,
    ExtractFilters,
    ExtractStats,
    build_export_sql,
    iter_records,
    match_wh_term,
    normalize_aact_phase,
    normalize_aact_status,
    normalize_aact_study_type,
    row_to_record,
)
from lacuna_ct.constants import PHASE_TO_NUM


class NormaliserTest(unittest.TestCase):
    def test_status(self) -> None:
        cases = {
            "COMPLETED": "COMPLETED",
            "Completed": "COMPLETED",
            "Active, not recruiting": "ACTIVE_NOT_RECRUITING",
            "ACTIVE_NOT_RECRUITING": "ACTIVE_NOT_RECRUITING",
            "Enrolling by invitation": "ENROLLING_BY_INVITATION",
            "Not yet recruiting": "NOT_YET_RECRUITING",
            None: "Unknown",
            "   ": "Unknown",
            "--": "Unknown",
        }
        for raw, expected in cases.items():
            with self.subTest(raw=raw):
                self.assertEqual(normalize_aact_status(raw), expected)

    def test_phase_always_maps_to_a_known_key(self) -> None:
        cases = {
            "PHASE2": "PHASE2",
            "Phase 2": "PHASE2",
            "PHASE1/PHASE2": "PHASE1",
            "Phase 1/Phase 2": "PHASE1",
            "Early Phase 1": "EARLY_PHASE1",
            "EARLY_PHASE1": "EARLY_PHASE1",
            "N/A": "NA",
            "NA": "NA",
            "Not Applicable": "NA",
            None: "Not Applicable",
            "": "Not Applicable",
        }
        for raw, expected in cases.items():
            with self.subTest(raw=raw):
                self.assertEqual(normalize_aact_phase(raw), expected)
                self.assertIn(expected, PHASE_TO_NUM)

    def test_study_type(self) -> None:
        self.assertEqual(normalize_aact_study_type("Interventional"), "INTERVENTIONAL")
        self.assertEqual(
            normalize_aact_study_type("Observational [Patient Registry]"),
            "OBSERVATIONAL_PATIENT_REGISTRY",
        )
        self.assertEqual(normalize_aact_study_type(None), "UNKNOWN")
        self.assertEqual(normalize_aact_study_type("??"), "UNKNOWN")

    def test_wh_term_prefers_longest_match(self) -> None:
        self.assertEqual(match_wh_term("Postpartum Depression"), "postpartum depression")
        self.assertEqual(match_wh_term("Polycystic Ovary Syndrome"), "polycystic ovary syndrome")
        self.assertIsNone(match_wh_term("Type 2 Diabetes Mellitus"))
        self.assertIsNone(match_wh_term(""))


class SqlBuilderTest(unittest.TestCase):
    def test_default_is_full_registry(self) -> None:
        sql, params = build_export_sql()
        self.assertEqual(params, ())
        self.assertNotIn("LIMIT", sql)
        self.assertNotIn("LIKE", sql)
        self.assertNotIn("%s", sql)
        self.assertIn('FROM "ctgov".studies st', sql)
        self.assertIn("ORDER BY st.nct_id", sql)

    def test_filters_and_limit_are_parameterised(self) -> None:
        filters = ExtractFilters(terminal_only=True, interventional_only=True, limit=50)
        sql, params = build_export_sql(schema="aact", filters=filters)
        self.assertEqual(sql.count("%s"), 3)
        self.assertEqual(
            params, (["COMPLETED", "TERMINATED", "WITHDRAWN", "SUSPENDED"], "INTERVENTIONAL", 50)
        )
        self.assertIn('FROM "aact".studies st', sql)

    def test_bad_schema_and_limit_are_rejected(self) -> None:
        with self.assertRaises(AactConfigError):
            build_export_sql(schema="ctgov; DROP TABLE x")
        for bad in (0, -5):
            with self.subTest(limit=bad), self.assertRaises(AactConfigError):
                ExtractFilters(limit=bad)

    def test_filters_round_trip(self) -> None:
        self.assertEqual(
            ExtractFilters(terminal_only=True).to_dict(),
            {"terminal_only": True, "interventional_only": False, "limit": None},
        )


class RowConversionTest(unittest.TestCase):
    def test_completed_wh_row(self) -> None:
        record = row_to_record(make_row(1))
        self.assertEqual(record.nct_id, "NCT00000001")
        self.assertEqual(record.label_wh, 1)
        self.assertEqual(record.source_query, "aact:endometriosis")
        self.assertEqual(record.label_completed, 1)
        self.assertEqual(record.label_terminated, 0)
        self.assertEqual(record.sponsor_class, "industry")
        self.assertTrue(record.has_results)
        self.assertEqual(record.start_year, 2011)

    def test_legacy_strings_and_nulls(self) -> None:
        record = row_to_record(
            make_row(
                2,
                status="Active, not recruiting",
                phase="Phase 1/Phase 2",
                title=None,
                condition=None,
                sponsor=None,
                enrollment=None,
                interventions=None,
                has_results=None,
                study_type="Interventional",
                start_year=None,
            )
        )
        self.assertEqual(record.status, "ACTIVE_NOT_RECRUITING")
        self.assertIsNone(record.label_completed)
        self.assertEqual(record.label_terminated, 0)
        self.assertEqual(record.phase, "PHASE1")
        self.assertEqual(record.label_wh, 0)
        self.assertEqual(record.source_query, UNMATCHED_SOURCE_QUERY)
        self.assertEqual((record.title, record.condition, record.interventions), ("", "", ""))
        self.assertEqual(record.sponsor, "Unknown")
        self.assertEqual(record.sponsor_class, "other")
        self.assertEqual(record.enrollment, 0)
        self.assertFalse(record.has_results)
        self.assertEqual(record.study_type, "INTERVENTIONAL")
        self.assertIsNone(record.start_year)

    def test_stopped_statuses_are_negative_labels(self) -> None:
        for status in ("TERMINATED", "Withdrawn", "SUSPENDED"):
            with self.subTest(status=status):
                record = row_to_record(make_row(3, status=status))
                self.assertEqual(record.label_completed, 0)
                self.assertEqual(record.label_terminated, 1)

    def test_wrong_width_raises(self) -> None:
        with self.assertRaises(AactExtractionError):
            row_to_record(make_row(4)[:-1])

    def test_non_integer_fields_raise_with_context(self) -> None:
        for field in ("enrollment", "start_year"):
            with self.subTest(field=field), self.assertRaises(AactExtractionError) as caught:
                row_to_record(make_row(5, **{field: "many"}))
            self.assertIn("NCT00000005", str(caught.exception))
            self.assertIn(field, str(caught.exception))

    def test_iter_records_counts_what_it_skips(self) -> None:
        rows = [make_row(1), make_row(1), make_row(2, nct_id=None), make_row(3, nct_id="  "), make_row(4)]
        stats = ExtractStats()
        ids = [r.nct_id for r in iter_records(rows, stats)]
        self.assertEqual(ids, ["NCT00000001", "NCT00000004"])
        self.assertEqual(
            stats.to_dict(),
            {"rows_read": 5, "records": 2, "blank_ids_skipped": 2, "duplicates_skipped": 1},
        )


if __name__ == "__main__":
    unittest.main()
