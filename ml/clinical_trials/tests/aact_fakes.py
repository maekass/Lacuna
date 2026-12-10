"""In-memory stand-ins for a psycopg2 connection, shared by the AACT tests."""

from __future__ import annotations

from typing import Any, Iterator, Sequence

from lacuna_ct.aact_schema import REQUIRED_COLUMNS

_CANONICAL_TYPE = {
    "text": "character varying",
    "integer": "integer",
    "date": "date",
    "boolean": "boolean",
}


class FakeDbError(Exception):
    """Plays the role of ``psycopg2.Error``."""


def full_columns() -> list[tuple[str, str, str]]:
    return [
        (table, column, _CANONICAL_TYPE[kind])
        for table, columns in REQUIRED_COLUMNS.items()
        for column, kind in columns.items()
    ]


def make_row(index: int, **overrides: Any) -> tuple[Any, ...]:
    """One export row in SELECT order. Defaults give a completed endometriosis trial."""
    base: dict[str, Any] = {
        "nct_id": f"NCT{index:08d}",
        "title": f"Study {index}",
        "phase": "PHASE2",
        "status": "COMPLETED",
        "condition": "Endometriosis",
        "sponsor": "Acme Therapeutics",
        "enrollment": 100 + index,
        "interventions": "Drug X, Placebo",
        "has_results": True,
        "study_type": "INTERVENTIONAL",
        "start_year": 2010 + index % 12,
    }
    base.update(overrides)
    return tuple(base.values())


def make_rows(count: int = 160) -> list[tuple[Any, ...]]:
    """A cohort that passes every validation check, in both AACT string styles."""
    rows: list[tuple[Any, ...]] = []
    for i in range(1, count + 1):
        overrides: dict[str, Any] = {}
        if i % 4 == 0:
            overrides.update(status="Terminated", enrollment=3)
        elif i % 9 == 0:
            overrides.update(status="Active, not recruiting", has_results=False)
        if i % 2 == 0:
            overrides.update(condition="Type 2 Diabetes Mellitus", sponsor="State University")
        if i % 7 == 0:
            overrides.update(phase="Phase 1/Phase 2")
        rows.append(make_row(i, **overrides))
    return rows


class FakeCursor:
    def __init__(self, connection: "FakeConnection", name: str | None) -> None:
        self.connection = connection
        self.name = name
        self.itersize = 2000
        self.closed = False
        self._result: list[Sequence[Any]] = []

    def execute(self, query: str, params: Sequence[Any] | None = None) -> None:
        self.connection.executed.append((query, params))
        if self.connection.fail_on is not None and self.connection.fail_on in query:
            raise FakeDbError("simulated driver failure")
        if "information_schema.columns" in query:
            self._result = list(self.connection.columns)
        elif "COUNT(*)" in query:
            self._result = [(self.connection.studies_count,)]
        else:
            self._result = list(self.connection.rows)

    def fetchall(self) -> list[Sequence[Any]]:
        return list(self._result)

    def fetchone(self) -> Sequence[Any] | None:
        return self._result[0] if self._result else None

    def __iter__(self) -> Iterator[Sequence[Any]]:
        return iter(self._result)

    def close(self) -> None:
        self.closed = True


class FakeConnection:
    def __init__(
        self,
        *,
        rows: list[tuple[Any, ...]] | None = None,
        columns: list[tuple[str, str, str]] | None = None,
        studies_count: int | None = None,
        fail_on: str | None = None,
    ) -> None:
        self.rows = make_rows() if rows is None else rows
        self.columns = full_columns() if columns is None else columns
        self.studies_count = len(self.rows) if studies_count is None else studies_count
        self.fail_on = fail_on
        self.executed: list[tuple[str, Sequence[Any] | None]] = []
        self.cursors: list[FakeCursor] = []
        self.readonly: bool | None = None
        self.closed = False

    def cursor(self, name: str | None = None) -> FakeCursor:
        cursor = FakeCursor(self, name)
        self.cursors.append(cursor)
        return cursor

    def set_session(self, *, readonly: bool) -> None:
        self.readonly = readonly

    def close(self) -> None:
        self.closed = True
