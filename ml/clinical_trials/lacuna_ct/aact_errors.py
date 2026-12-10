"""Typed error hierarchy for the AACT extraction and validation pipeline.

Every failure the pipeline can anticipate is raised as an ``AactError`` subclass
so the CLI can map it to a stable exit code and callers never have to parse
driver-specific exceptions.
"""

from __future__ import annotations

from typing import ClassVar


class AactError(RuntimeError):
    """Base class. ``exit_code`` is the process exit status used by the CLI."""

    exit_code: ClassVar[int] = 1


class AactConfigError(AactError):
    """Invalid arguments, missing driver, or a protected output path."""

    exit_code: ClassVar[int] = 2


class AactConnectionError(AactError):
    """The database could not be reached or refused the session."""

    exit_code: ClassVar[int] = 3


class AactSchemaError(AactError):
    """Required tables or columns are absent, mistyped, or under-populated."""

    exit_code: ClassVar[int] = 4


class AactExtractionError(AactError):
    """A query failed or a row could not be converted to a ``TrialRecord``."""

    exit_code: ClassVar[int] = 5


class AactValidationError(AactError):
    """The extracted snapshot failed a blocking validation check."""

    exit_code: ClassVar[int] = 6


class AactOutputError(AactError):
    """The snapshot, sidecar, or report could not be written or re-verified."""

    exit_code: ClassVar[int] = 7
