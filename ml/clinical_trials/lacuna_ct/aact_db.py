"""Database boundary for the AACT pipeline: driver loading, connection, DSN redaction.

The rest of the pipeline depends only on the ``ConnectionLike`` / ``CursorLike``
protocols, so tests inject an in-memory fake and never need Postgres.
"""

from __future__ import annotations

import importlib
import re
from types import ModuleType
from typing import Any, Iterator, Protocol, Sequence, cast
from urllib.parse import urlsplit

from lacuna_ct.aact_errors import AactConfigError, AactConnectionError

Row = Sequence[Any]


class CursorLike(Protocol):
    itersize: int

    def execute(self, query: str, params: Sequence[Any] | None = None) -> Any: ...

    def fetchall(self) -> Sequence[Row]: ...

    def fetchone(self) -> Row | None: ...

    def __iter__(self) -> Iterator[Row]: ...

    def close(self) -> None: ...


class ConnectionLike(Protocol):
    def cursor(self, name: str | None = None) -> CursorLike: ...

    def set_session(self, *, readonly: bool) -> None: ...

    def close(self) -> None: ...


def _load_driver() -> ModuleType | None:
    try:
        return importlib.import_module("psycopg2")
    except ImportError:
        return None


_DRIVER = _load_driver()

#: Driver exceptions the pipeline converts to ``AactError``. Empty when psycopg2 is absent.
DB_ERRORS: tuple[type[Exception], ...] = (_DRIVER.Error,) if _DRIVER is not None else ()

_PASSWORD_KEY = re.compile(r"password\s*=\s*", re.IGNORECASE)


def _password_value_length(value: str) -> int:
    """Length of a libpq password token, including a quoted value with backslash escapes."""
    if value.startswith("'"):
        index = 1
        while index < len(value):
            if value[index] == "\\" and index + 1 < len(value):
                index += 2
                continue
            if value[index] == "'":
                return index + 1
            index += 1
        return len(value)
    end = 0
    while end < len(value) and not value[end].isspace():
        end += 1
    return end


def _redact_keyword_passwords(dsn: str) -> str:
    pieces: list[str] = []
    cursor = 0
    for match in _PASSWORD_KEY.finditer(dsn):
        pieces.append(dsn[cursor : match.end()])
        pieces.append("***")
        cursor = match.end() + _password_value_length(dsn[match.end() :])
    pieces.append(dsn[cursor:])
    return "".join(pieces)


def redact_dsn(dsn: str) -> str:
    """Return a loggable form of ``dsn`` with credentials removed."""
    if "://" in dsn:
        try:
            parts = urlsplit(dsn)
            port = f":{parts.port}" if parts.port else ""
        except ValueError:
            return "<unparseable dsn>"
        return f"{parts.scheme}://{parts.hostname or '?'}{port}{parts.path}"
    return _redact_keyword_passwords(dsn)


def default_connect(dsn: str) -> ConnectionLike:
    """Open a psycopg2 connection. Raises ``AactConfigError`` / ``AactConnectionError``."""
    if _DRIVER is None:
        raise AactConfigError("psycopg2-binary is required: pip install psycopg2-binary")
    try:
        connection = _DRIVER.connect(dsn)
    except DB_ERRORS as exc:
        # The driver message can echo connection parameters; log only the type.
        raise AactConnectionError(
            f"Could not connect to {redact_dsn(dsn)} ({type(exc).__name__})"
        ) from exc
    return cast(ConnectionLike, connection)
