"""Full-registry extraction of ``TrialRecord`` rows from AACT.

No condition-query frame and no page cap: every study in ``<schema>.studies``
that passes the optional filters is exported. Values are normalised to the
ClinicalTrials.gov API v2 enums the rest of ``lacuna_ct`` already expects.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Iterable, Iterator, Sequence

from lacuna_ct.aact_errors import AactConfigError, AactExtractionError
from lacuna_ct.aact_schema import DEFAULT_SCHEMA, validate_identifier
from lacuna_ct.constants import WH_CONDITION_QUERIES, WH_KEYWORDS
from lacuna_ct.fetch_training_data import TrialRecord, _sponsor_class
from lacuna_ct.labels import label_completed, label_terminated

AACT_SOURCE = "aact_postgres"
UNMATCHED_SOURCE_QUERY = "aact:none"
TERMINAL_STATUSES: tuple[str, ...] = ("COMPLETED", "TERMINATED", "WITHDRAWN", "SUSPENDED")
ROW_WIDTH = 11

_NON_ALPHA = re.compile(r"[^A-Z]+")
_PHASE_SEPARATORS = re.compile(r"[\s_]+")
_NOT_APPLICABLE = frozenset({"NA", "N/A", "NOT APPLICABLE", "NOT_APPLICABLE"})

#: Longest term first so "postpartum depression" wins over "postpartum".
WH_MATCH_TERMS: tuple[str, ...] = tuple(
    sorted(
        {q.lower() for q in WH_CONDITION_QUERIES} | set(WH_KEYWORDS),
        key=lambda term: (-len(term), term),
    )
)


@dataclass(frozen=True)
class ExtractFilters:
    """Row filters applied in SQL. ``limit`` is for smoke tests (oldest NCT ids first)."""

    terminal_only: bool = False
    interventional_only: bool = False
    limit: int | None = None

    def __post_init__(self) -> None:
        if self.limit is not None and self.limit <= 0:
            raise AactConfigError("limit must be a positive integer")

    def to_dict(self) -> dict[str, Any]:
        return {
            "terminal_only": self.terminal_only,
            "interventional_only": self.interventional_only,
            "limit": self.limit,
        }


@dataclass
class ExtractStats:
    rows_read: int = 0
    records: int = 0
    blank_ids_skipped: int = 0
    duplicates_skipped: int = 0

    def to_dict(self) -> dict[str, int]:
        return {
            "rows_read": self.rows_read,
            "records": self.records,
            "blank_ids_skipped": self.blank_ids_skipped,
            "duplicates_skipped": self.duplicates_skipped,
        }


def normalize_aact_status(raw: str | None) -> str:
    """Map legacy ('Active, not recruiting') and current enums to API v2 form."""
    if not raw or not raw.strip():
        return "Unknown"
    return _NON_ALPHA.sub("_", raw.upper()).strip("_") or "Unknown"


def normalize_aact_phase(raw: str | None) -> str:
    """Return a ``PHASE_TO_NUM`` key. Combined phases keep the first, as the API path does."""
    if not raw or not raw.strip():
        return "Not Applicable"
    token = raw.strip().upper()
    if token in _NOT_APPLICABLE:
        return "NA"
    first = _PHASE_SEPARATORS.sub("", token.split("/")[0])
    return "EARLY_PHASE1" if first == "EARLYPHASE1" else first


def normalize_aact_study_type(raw: str | None) -> str:
    if not raw or not raw.strip():
        return "UNKNOWN"
    return _NON_ALPHA.sub("_", raw.upper()).strip("_") or "UNKNOWN"


def match_wh_term(condition: str) -> str | None:
    """Longest women's-health term found in the condition string, else ``None``."""
    lower = condition.lower()
    for term in WH_MATCH_TERMS:
        if term in lower:
            return term
    return None


def build_export_sql(
    *, schema: str = DEFAULT_SCHEMA, filters: ExtractFilters | None = None
) -> tuple[str, tuple[Any, ...]]:
    """Return ``(sql, params)``. One row per study; child tables are pre-aggregated."""
    s = validate_identifier(schema)
    active = filters or ExtractFilters()
    where: list[str] = ["st.nct_id IS NOT NULL"]
    params: list[Any] = []
    if active.terminal_only:
        where.append("UPPER(st.overall_status) = ANY(%s)")
        params.append(list(TERMINAL_STATUSES))
    if active.interventional_only:
        where.append("UPPER(st.study_type) = %s")
        params.append("INTERVENTIONAL")

    sql = f"""
SELECT
    st.nct_id,
    COALESCE(st.brief_title, '')            AS title,
    st.phase                                AS phase,
    st.overall_status                       AS status,
    COALESCE(cond.names, '')                AS condition,
    COALESCE(sp.name, 'Unknown')            AS sponsor,
    COALESCE(st.enrollment, 0)              AS enrollment,
    COALESCE(iv.names, '')                  AS interventions,
    COALESCE(cv.has_results, FALSE)         AS has_results,
    st.study_type                           AS study_type,
    EXTRACT(YEAR FROM st.start_date)::int   AS start_year
FROM {s}.studies st
LEFT JOIN (
    SELECT DISTINCT ON (nct_id) nct_id, name
    FROM {s}.sponsors
    WHERE LOWER(lead_or_collaborator) = 'lead'
    ORDER BY nct_id, name
) sp ON sp.nct_id = st.nct_id
LEFT JOIN (
    SELECT nct_id, string_agg(name, ', ' ORDER BY name) AS names
    FROM {s}.conditions
    WHERE name IS NOT NULL
    GROUP BY nct_id
) cond ON cond.nct_id = st.nct_id
LEFT JOIN (
    SELECT nct_id, string_agg(name, ', ' ORDER BY name) AS names
    FROM {s}.interventions
    WHERE name IS NOT NULL
    GROUP BY nct_id
) iv ON iv.nct_id = st.nct_id
LEFT JOIN (
    SELECT nct_id, bool_or(were_results_reported) AS has_results
    FROM {s}.calculated_values
    GROUP BY nct_id
) cv ON cv.nct_id = st.nct_id
WHERE {" AND ".join(where)}
ORDER BY st.nct_id
"""
    if active.limit is not None:
        sql += "LIMIT %s\n"
        params.append(int(active.limit))
    return sql, tuple(params)


def _to_int(value: Any, *, field: str, nct_id: str, default: int | None) -> int | None:
    if value is None:
        return default
    try:
        return int(value)
    except (TypeError, ValueError) as exc:
        raise AactExtractionError(f"{nct_id}: {field}={value!r} is not an integer") from exc


def row_to_record(row: Sequence[Any]) -> TrialRecord:
    """Convert one export row to a ``TrialRecord``. Raises ``AactExtractionError``."""
    if len(row) != ROW_WIDTH:
        raise AactExtractionError(f"Expected {ROW_WIDTH} columns from AACT export, got {len(row)}")
    (
        raw_nct,
        title,
        phase,
        status,
        condition,
        sponsor,
        enrollment,
        interventions,
        has_results,
        study_type,
        start_year,
    ) = row
    nct_id = str(raw_nct).strip()
    status_norm = normalize_aact_status(status)
    condition_text = str(condition) if condition else ""
    sponsor_name = str(sponsor) if sponsor else "Unknown"
    term = match_wh_term(condition_text)
    enrollment_value = _to_int(enrollment, field="enrollment", nct_id=nct_id, default=0)
    return TrialRecord(
        nct_id=nct_id,
        title=str(title) if title else "",
        phase=normalize_aact_phase(phase),
        status=status_norm,
        condition=condition_text,
        sponsor=sponsor_name,
        enrollment=enrollment_value if enrollment_value is not None else 0,
        interventions=str(interventions) if interventions else "",
        label_wh=1 if term else 0,
        label_terminated=label_terminated(status_norm),
        source_query=f"aact:{term}" if term else UNMATCHED_SOURCE_QUERY,
        has_results=bool(has_results),
        study_type=normalize_aact_study_type(study_type),
        label_completed=label_completed(status_norm),
        start_year=_to_int(start_year, field="start_year", nct_id=nct_id, default=None),
        sponsor_class=_sponsor_class(sponsor_name),
    )


def iter_records(rows: Iterable[Sequence[Any]], stats: ExtractStats) -> Iterator[TrialRecord]:
    """Yield one record per distinct NCT id, counting what was skipped in ``stats``."""
    seen: set[str] = set()
    for row in rows:
        stats.rows_read += 1
        nct = str(row[0]).strip() if row and row[0] is not None else ""
        if not nct:
            stats.blank_ids_skipped += 1
            continue
        if nct in seen:
            stats.duplicates_skipped += 1
            continue
        seen.add(nct)
        stats.records += 1
        yield row_to_record(row)
