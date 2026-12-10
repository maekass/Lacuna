"""Schema preflight for a loaded AACT database.

Runs before any export so a renamed column, a wrong type, or a partial restore
fails with a named problem instead of a mid-stream SQL error or silent nulls.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Literal, Mapping

from lacuna_ct.aact_db import CursorLike
from lacuna_ct.aact_errors import AactConfigError, AactSchemaError

DEFAULT_SCHEMA = "ctgov"

ColumnKind = Literal["text", "integer", "date", "boolean"]

#: table -> column -> kind the export SQL relies on.
REQUIRED_COLUMNS: Mapping[str, Mapping[str, ColumnKind]] = {
    "studies": {
        "nct_id": "text",
        "brief_title": "text",
        "phase": "text",
        "overall_status": "text",
        "enrollment": "integer",
        "study_type": "text",
        "start_date": "date",
    },
    "sponsors": {"nct_id": "text", "name": "text", "lead_or_collaborator": "text"},
    "conditions": {"nct_id": "text", "name": "text"},
    "interventions": {"nct_id": "text", "name": "text"},
    "calculated_values": {"nct_id": "text", "were_results_reported": "boolean"},
}

_KIND_TYPES: Mapping[ColumnKind, frozenset[str]] = {
    "text": frozenset({"character varying", "text", "character"}),
    "integer": frozenset({"integer", "bigint", "smallint", "numeric"}),
    "date": frozenset({"date", "timestamp without time zone", "timestamp with time zone"}),
    "boolean": frozenset({"boolean"}),
}

_IDENTIFIER = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def validate_identifier(name: str) -> str:
    """Return ``name`` if it is a plain SQL identifier."""
    if not _IDENTIFIER.match(name):
        raise AactConfigError(f"Invalid schema name: {name!r}")
    return name


def quote_identifier(name: str) -> str:
    """Quote a validated identifier so Postgres keeps its case."""
    return '"' + validate_identifier(name) + '"'


@dataclass(frozen=True)
class SchemaReport:
    schema: str
    missing_tables: tuple[str, ...]
    missing_columns: tuple[str, ...]
    type_mismatches: tuple[str, ...]
    studies_row_count: int | None
    min_studies: int

    @property
    def problems(self) -> tuple[str, ...]:
        found: list[str] = []
        found.extend(f"missing table {self.schema}.{t}" for t in self.missing_tables)
        found.extend(f"missing column {c}" for c in self.missing_columns)
        found.extend(f"unexpected type {m}" for m in self.type_mismatches)
        if self.studies_row_count is not None and self.studies_row_count < self.min_studies:
            found.append(
                f"{self.schema}.studies has {self.studies_row_count} rows; "
                f"expected at least {self.min_studies}"
            )
        return tuple(found)

    @property
    def ok(self) -> bool:
        return not self.problems

    def to_dict(self) -> dict[str, Any]:
        return {
            "schema": self.schema,
            "ok": self.ok,
            "missing_tables": list(self.missing_tables),
            "missing_columns": list(self.missing_columns),
            "type_mismatches": list(self.type_mismatches),
            "studies_row_count": self.studies_row_count,
            "min_studies": self.min_studies,
        }


def inspect_schema(
    cursor: CursorLike, schema: str = DEFAULT_SCHEMA, *, min_studies: int = 1
) -> SchemaReport:
    """Compare ``information_schema`` with ``REQUIRED_COLUMNS`` and count studies."""
    name = validate_identifier(schema)
    if min_studies < 0:
        raise AactConfigError("min_studies must be >= 0")
    cursor.execute(
        "SELECT table_name, column_name, data_type FROM information_schema.columns "
        "WHERE table_schema = %s AND table_name = ANY(%s)",
        (name, list(REQUIRED_COLUMNS)),
    )
    present: dict[str, dict[str, str]] = {}
    for table, column, data_type in cursor.fetchall():
        present.setdefault(str(table), {})[str(column)] = str(data_type).lower()

    missing_tables: list[str] = []
    missing_columns: list[str] = []
    type_mismatches: list[str] = []
    for table, columns in REQUIRED_COLUMNS.items():
        if table not in present:
            missing_tables.append(table)
            continue
        for column, kind in columns.items():
            actual = present[table].get(column)
            if actual is None:
                missing_columns.append(f"{table}.{column}")
            elif actual not in _KIND_TYPES[kind]:
                type_mismatches.append(f"{table}.{column}: {actual} (expected {kind})")

    studies_row_count: int | None = None
    if "nct_id" in present.get("studies", {}):
        cursor.execute(f"SELECT COUNT(*) FROM {quote_identifier(name)}.studies")
        row = cursor.fetchone()
        studies_row_count = int(row[0]) if row is not None else 0

    return SchemaReport(
        schema=name,
        missing_tables=tuple(missing_tables),
        missing_columns=tuple(missing_columns),
        type_mismatches=tuple(type_mismatches),
        studies_row_count=studies_row_count,
        min_studies=min_studies,
    )


def require_schema(report: SchemaReport) -> None:
    """Raise ``AactSchemaError`` listing every problem in ``report``."""
    if not report.ok:
        raise AactSchemaError(
            f"AACT schema check failed for '{report.schema}': " + "; ".join(report.problems)
        )
