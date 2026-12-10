"""Validation of an extracted AACT snapshot before it is written or trained on.

Checks are data-quality gates, not model gates: they catch a broken join, a
vocabulary change, or a cohort the production trainer would reject. ``error``
checks block the snapshot; ``warning`` checks are reported and logged.
"""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal, Sequence

from lacuna_ct.aact_errors import AactConfigError
from lacuna_ct.aact_extract import ExtractFilters
from lacuna_ct.constants import PHASE_TO_NUM
from lacuna_ct.fetch_training_data import TrialRecord
from lacuna_ct.labels import label_completed, label_terminated

Severity = Literal["error", "warning"]

NCT_ID = re.compile(r"^NCT\d{8}$")

#: ClinicalTrials.gov API v2 overall-status enums, plus the pipeline's null marker.
KNOWN_STATUSES: frozenset[str] = frozenset(
    {
        "COMPLETED",
        "TERMINATED",
        "WITHDRAWN",
        "SUSPENDED",
        "RECRUITING",
        "ACTIVE_NOT_RECRUITING",
        "ENROLLING_BY_INVITATION",
        "NOT_YET_RECRUITING",
        "AVAILABLE",
        "NO_LONGER_AVAILABLE",
        "TEMPORARILY_NOT_AVAILABLE",
        "APPROVED_FOR_MARKETING",
        "WITHHELD",
        "UNKNOWN",
        "UNKNOWN_STATUS",
        "Unknown",
    }
)


@dataclass(frozen=True)
class ValidationThresholds:
    min_records: int = 1
    min_labeled: int = 100
    max_unknown_vocab_fraction: float = 0.01
    min_start_year_coverage: float = 0.90
    min_title_fraction: float = 0.99
    min_condition_fraction: float = 0.90
    min_known_sponsor_fraction: float = 0.95
    min_start_year: int = 1900
    max_future_years: int = 10

    def __post_init__(self) -> None:
        if self.min_records < 0 or self.min_labeled < 0:
            raise AactConfigError("min_records and min_labeled must be >= 0")


@dataclass(frozen=True)
class CheckResult:
    name: str
    severity: Severity
    passed: bool
    observed: str
    detail: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "severity": self.severity,
            "passed": self.passed,
            "observed": self.observed,
            "detail": self.detail,
        }


@dataclass(frozen=True)
class ValidationReport:
    checks: tuple[CheckResult, ...]
    summary: dict[str, Any]

    @property
    def errors(self) -> tuple[CheckResult, ...]:
        return tuple(c for c in self.checks if not c.passed and c.severity == "error")

    @property
    def warnings(self) -> tuple[CheckResult, ...]:
        return tuple(c for c in self.checks if not c.passed and c.severity == "warning")

    @property
    def passed(self) -> bool:
        return not self.errors

    def to_dict(self) -> dict[str, Any]:
        return {
            "passed": self.passed,
            "error_count": len(self.errors),
            "warning_count": len(self.warnings),
            "checks": [c.to_dict() for c in self.checks],
            "summary": self.summary,
        }


def _fraction(part: int, whole: int) -> float:
    return part / whole if whole else 0.0


def _vocabulary_check(
    name: str, values: Sequence[str], known: frozenset[str], max_fraction: float
) -> CheckResult:
    unknown = Counter(v for v in values if v not in known)
    fraction = _fraction(sum(unknown.values()), len(values))
    sample = ", ".join(f"{value!r}×{count}" for value, count in unknown.most_common(5))
    return CheckResult(
        name=name,
        severity="error" if fraction > max_fraction else "warning",
        passed=not unknown,
        observed=f"{sum(unknown.values())} unknown ({fraction:.2%})",
        detail=f"Unrecognised values: {sample}" if unknown else "All values recognised.",
    )


def _minimum_fraction_check(
    name: str, hits: int, total: int, minimum: float, detail: str
) -> CheckResult:
    fraction = _fraction(hits, total)
    return CheckResult(
        name=name,
        severity="warning",
        passed=total == 0 or fraction >= minimum,
        observed=f"{hits}/{total} ({fraction:.2%})",
        detail=f"{detail} Minimum {minimum:.0%}.",
    )


def validate_records(
    records: Sequence[TrialRecord],
    *,
    filters: ExtractFilters | None = None,
    thresholds: ValidationThresholds | None = None,
    as_of_year: int | None = None,
) -> ValidationReport:
    """Run every check and return a report. Never raises on bad data."""
    limits = thresholds or ValidationThresholds()
    active = filters or ExtractFilters()
    year_now = as_of_year if as_of_year is not None else datetime.now(timezone.utc).year
    total = len(records)
    checks: list[CheckResult] = []

    checks.append(
        CheckResult(
            "non_empty",
            "error",
            total >= limits.min_records,
            f"{total} records",
            f"At least {limits.min_records} record(s) required.",
        )
    )

    id_counts = Counter(r.nct_id for r in records)
    duplicates = [nct for nct, count in id_counts.items() if count > 1]
    checks.append(
        CheckResult(
            "unique_nct_ids",
            "error",
            not duplicates,
            f"{len(duplicates)} duplicated ids",
            f"Duplicates: {duplicates[:5]}" if duplicates else "Every NCT id is unique.",
        )
    )

    malformed = [r.nct_id for r in records if not NCT_ID.match(r.nct_id)]
    checks.append(
        CheckResult(
            "nct_id_format",
            "error",
            not malformed,
            f"{len(malformed)} malformed ids",
            f"Examples: {malformed[:5]}" if malformed else "All ids match NCT + 8 digits.",
        )
    )

    checks.append(
        _vocabulary_check(
            "status_vocabulary",
            [r.status for r in records],
            KNOWN_STATUSES,
            limits.max_unknown_vocab_fraction,
        )
    )
    checks.append(
        _vocabulary_check(
            "phase_vocabulary",
            [r.phase for r in records],
            frozenset(PHASE_TO_NUM),
            limits.max_unknown_vocab_fraction,
        )
    )

    mislabeled = [
        r.nct_id
        for r in records
        if r.label_completed != label_completed(r.status)
        or r.label_terminated != label_terminated(r.status)
    ]
    checks.append(
        CheckResult(
            "label_consistency",
            "error",
            not mislabeled,
            f"{len(mislabeled)} inconsistent rows",
            f"Labels disagree with status for: {mislabeled[:5]}"
            if mislabeled
            else "Labels match labels.py for every status.",
        )
    )

    negative = [r.nct_id for r in records if r.enrollment < 0]
    checks.append(
        CheckResult(
            "enrollment_non_negative",
            "error",
            not negative,
            f"{len(negative)} negative values",
            f"Examples: {negative[:5]}" if negative else "No negative enrollment.",
        )
    )

    labeled = [r for r in records if r.label_completed is not None]
    completed = sum(1 for r in labeled if r.label_completed == 1)
    stopped = len(labeled) - completed
    checks.append(
        CheckResult(
            "completion_label_volume",
            "error",
            len(labeled) >= limits.min_labeled,
            f"{len(labeled)} labeled rows",
            f"The production trainer needs at least {limits.min_labeled} labeled rows.",
        )
    )
    checks.append(
        CheckResult(
            "both_outcome_classes",
            "error",
            completed > 0 and stopped > 0,
            f"{completed} completed, {stopped} stopped",
            "Both outcome classes are required to train or evaluate.",
        )
    )

    if active.terminal_only:
        unlabeled = total - len(labeled)
        checks.append(
            CheckResult(
                "terminal_only_respected",
                "error",
                unlabeled == 0,
                f"{unlabeled} unlabeled rows",
                "With terminal_only every row must carry a completion label.",
            )
        )
    if active.interventional_only:
        others = sum(1 for r in records if r.study_type != "INTERVENTIONAL")
        checks.append(
            CheckResult(
                "interventional_only_respected",
                "error",
                others == 0,
                f"{others} non-interventional rows",
                "With interventional_only every row must be INTERVENTIONAL.",
            )
        )

    years = [r.start_year for r in records if r.start_year is not None]
    out_of_range = [
        y for y in years if y < limits.min_start_year or y > year_now + limits.max_future_years
    ]
    checks.append(
        CheckResult(
            "start_year_range",
            "warning",
            not out_of_range,
            f"{len(out_of_range)} out of range",
            f"Expected {limits.min_start_year}–{year_now + limits.max_future_years}.",
        )
    )
    labeled_with_year = sum(1 for r in labeled if r.start_year is not None)
    checks.append(
        _minimum_fraction_check(
            "start_year_coverage_labeled",
            labeled_with_year,
            len(labeled),
            limits.min_start_year_coverage,
            "Labeled rows without a start year are dropped by the temporal split.",
        )
    )
    checks.append(
        _minimum_fraction_check(
            "title_present",
            sum(1 for r in records if r.title.strip()),
            total,
            limits.min_title_fraction,
            "Rows with a brief title.",
        )
    )
    checks.append(
        _minimum_fraction_check(
            "condition_present",
            sum(1 for r in records if r.condition.strip()),
            total,
            limits.min_condition_fraction,
            "Rows with at least one condition; a low share suggests a broken conditions join.",
        )
    )
    checks.append(
        _minimum_fraction_check(
            "sponsor_known",
            sum(1 for r in records if r.sponsor != "Unknown"),
            total,
            limits.min_known_sponsor_fraction,
            "Rows with a lead sponsor; a low share suggests a broken sponsors join.",
        )
    )

    wh_matched = sum(1 for r in records if r.label_wh == 1)
    checks.append(
        CheckResult(
            "wh_label_varies",
            "warning",
            0 < wh_matched < total,
            f"{wh_matched}/{total} matched",
            "A constant women's-health label means the keyword match is not working.",
        )
    )

    summary: dict[str, Any] = {
        "record_count": total,
        "labeled": len(labeled),
        "completed": completed,
        "stopped": stopped,
        "labeled_with_start_year": labeled_with_year,
        "wh_matched": wh_matched,
        "start_year_min": min(years) if years else None,
        "start_year_max": max(years) if years else None,
        "status_counts": dict(sorted(Counter(r.status for r in records).items())),
        "phase_counts": dict(sorted(Counter(r.phase for r in records).items())),
        "study_type_counts": dict(sorted(Counter(r.study_type for r in records).items())),
        "sponsor_class_counts": dict(sorted(Counter(r.sponsor_class for r in records).items())),
    }
    return ValidationReport(checks=tuple(checks), summary=summary)
