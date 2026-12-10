"""Schema preflight tests. No database required."""

from __future__ import annotations

import unittest

from aact_fakes import FakeConnection, full_columns

from lacuna_ct.aact_errors import AactConfigError, AactSchemaError
from lacuna_ct.aact_schema import inspect_schema, quote_identifier, require_schema, validate_identifier


def _inspect(**kwargs: object) -> object:
    min_studies = kwargs.pop("min_studies", 1)
    connection = FakeConnection(**kwargs)  # type: ignore[arg-type]
    return inspect_schema(connection.cursor(), "ctgov", min_studies=min_studies)  # type: ignore[arg-type]


class InspectSchemaTest(unittest.TestCase):
    def test_complete_schema_is_ok(self) -> None:
        report = _inspect()
        self.assertTrue(report.ok)
        self.assertEqual(report.problems, ())
        self.assertEqual(report.studies_row_count, 160)
        self.assertTrue(report.to_dict()["ok"])

    def test_missing_table_is_reported_once(self) -> None:
        columns = [c for c in full_columns() if c[0] != "calculated_values"]
        report = _inspect(columns=columns)
        self.assertEqual(report.missing_tables, ("calculated_values",))
        self.assertEqual(report.missing_columns, ())
        self.assertFalse(report.ok)

    def test_missing_column_is_named(self) -> None:
        columns = [c for c in full_columns() if c[:2] != ("studies", "overall_status")]
        report = _inspect(columns=columns)
        self.assertEqual(report.missing_columns, ("studies.overall_status",))

    def test_wrong_type_is_named(self) -> None:
        columns = [
            (t, c, "character varying" if (t, c) == ("studies", "start_date") else kind)
            for t, c, kind in full_columns()
        ]
        report = _inspect(columns=columns)
        self.assertEqual(len(report.type_mismatches), 1)
        self.assertIn("studies.start_date", report.type_mismatches[0])

    def test_alternate_compatible_types_are_accepted(self) -> None:
        columns = [
            (t, c, "text" if kind == "character varying" else kind) for t, c, kind in full_columns()
        ]
        self.assertTrue(_inspect(columns=columns).ok)

    def test_partial_load_fails_row_minimum(self) -> None:
        report = _inspect(studies_count=1200, min_studies=500_000)
        self.assertFalse(report.ok)
        self.assertIn("1200 rows", report.problems[0])

    def test_row_count_skipped_when_studies_missing(self) -> None:
        columns = [c for c in full_columns() if c[0] != "studies"]
        report = _inspect(columns=columns)
        self.assertIsNone(report.studies_row_count)

    def test_require_schema_lists_every_problem(self) -> None:
        columns = [
            c
            for c in full_columns()
            if c[0] != "sponsors" and c[:2] != ("studies", "enrollment")
        ]
        report = _inspect(columns=columns)
        with self.assertRaises(AactSchemaError) as caught:
            require_schema(report)
        message = str(caught.exception)
        self.assertIn("missing table ctgov.sponsors", message)
        self.assertIn("missing column studies.enrollment", message)

    def test_require_schema_passes_silently(self) -> None:
        require_schema(_inspect())

    def test_schema_name_is_validated(self) -> None:
        self.assertEqual(validate_identifier("ctgov_2026"), "ctgov_2026")
        for bad in ("ctgov; DROP TABLE x", "", "1ctgov", "ct-gov"):
            with self.subTest(bad=bad), self.assertRaises(AactConfigError):
                validate_identifier(bad)

    def test_negative_minimum_rejected(self) -> None:
        with self.assertRaises(AactConfigError):
            _inspect(min_studies=-1)

    def test_count_query_preserves_schema_case(self) -> None:
        connection = FakeConnection()
        inspect_schema(connection.cursor(), "CtGov")
        count_query = connection.executed[-1][0]
        self.assertIn(f"FROM {quote_identifier('CtGov')}.studies", count_query)
        self.assertNotIn("FROM CtGov.studies", count_query)

    def test_schema_query_is_parameterised(self) -> None:
        connection = FakeConnection()
        inspect_schema(connection.cursor(), "ctgov")
        query, params = connection.executed[0]
        self.assertEqual(query.count("%s"), 2)
        self.assertEqual(params[0], "ctgov")  # type: ignore[index]


if __name__ == "__main__":
    unittest.main()
