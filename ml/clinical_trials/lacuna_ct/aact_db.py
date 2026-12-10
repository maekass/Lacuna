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

_PASSWORD_KV = re.compile(r"(password\s*=\s*)('[^']*'|\S+)", re.IGNORECASE)


def redact_dsn(dsn: str) -> str:
    """Return a loggable form of ``dsn`` with credentials removed."""
    if "://" in dsn:
        try:
            parts = urlsplit(dsn)
            port = f":{parts.port}" if parts.port else ""
        except ValueError:
            return "<unparseable dsn>"
        return f"{parts.scheme}://{parts.hostname or '?'}{port}{parts.path}"
    return _PASSWORD_KV.sub(r"\1***", dsn)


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
