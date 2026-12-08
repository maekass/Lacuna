"""Load open-access GDC TSVs into the i2b2-style DuckDB store.

GDC open data carries day intervals, not calendar dates, so start_date and
birth_year stay NULL and intervals are stored as numeric facts. Categorical
values are slugged into concept_cd because observation_fact has no text-value
column and concept names must not contain spaces. Every load is
all-or-nothing: any contract violation rolls back.

Display goes through cohort.count, which suppresses counts of 1 to 10.
"""

from __future__ import annotations

import csv
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Iterable

from .i2b2 import ALLOWED_DATA_CLASSES, LoadError, Store

MISSING = frozenset({"", "'--", "--"})
ASSAYED = "_assayed"  # marker concept: the patient has open mutation data
_UNSAFE = re.compile(r"[^a-z0-9._-]+")
_GENE = re.compile(r"[A-Za-z0-9._-]+")


@dataclass(frozen=True)
class GdcSpec:
    """Column contract for one GDC TSV. Every header must be accounted for."""

    id_col: str
    categorical: tuple[str, ...] = ()
    numeric: dict[str, str] = field(default_factory=dict)  # column -> units_cd
    ignored: tuple[str, ...] = ()
    sex_col: str | None = None
    creates_patients: bool = False  # True only for the case-level file
    repeating: bool = False  # True for follow-up or treatment rows
    prefix: str = "GDC"


@dataclass
class GdcReport:
    rows: int = 0
    patients: int = 0
    facts: int = 0
    missing_cells: int = 0


def read_tsv(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    with Path(path).open(newline="", encoding="utf-8") as f:
        lines = (ln for ln in f if not ln.startswith("#"))
        reader = csv.DictReader(lines, delimiter="\t")
        header = list(reader.fieldnames or [])
        return header, list(reader)


def slug(text: str, where: str) -> str:
    """Lower-case code fragment with no spaces, so 'Alive' and 'alive' agree."""
    out = _UNSAFE.sub("_", text.strip().lower()).strip("_")
    if not out:
        raise LoadError(
            f"{where}: {text!r} has no usable characters for a concept code"
        )
    return out


def _check_header(header: list[str], spec: GdcSpec, name: str) -> None:
    dupes = sorted({h for h in header if header.count(h) > 1})
    if dupes:
        raise LoadError(f"{name}: duplicate columns {dupes}")
    mapped = {spec.id_col, *spec.categorical, *spec.numeric, *spec.ignored}
    if spec.sex_col:
        mapped.add(spec.sex_col)
    absent = sorted(mapped - set(header))
    if absent:
        raise LoadError(f"{name}: spec columns not in file {absent}")
    unmapped = sorted(set(header) - mapped)
    if unmapped:
        raise LoadError(f"{name}: unmapped columns {unmapped}")


def _cell(row: dict[str, str], col: str) -> str | None:
    v = (row.get(col) or "").strip()
    return None if v in MISSING else v


def _source(
    store: Store,
    project: str,
    release: str,
    data_class: str,
    file_name: str,
) -> str:
    if data_class not in ALLOWED_DATA_CLASSES:
        raise LoadError(
            f"data_class must be one of {sorted(ALLOWED_DATA_CLASSES)}"
        )
    if not release.strip():
        raise LoadError("a GDC data release label is required for provenance")
    source = f"GDC:{project}:{release.strip()}:{file_name}"
    seen = store.con.execute(
        "SELECT COUNT(*) FROM observation_fact WHERE sourcesystem_cd=?",
        [source],
    ).fetchone()[0]
    if seen:
        raise LoadError(
            f"{file_name}: already loaded for release {release.strip()!r}"
        )
    return source


def _transaction(store: Store, body: Callable[[], GdcReport]) -> GdcReport:
    snapshot = dict(store._pnum)
    store.con.execute("BEGIN TRANSACTION")
    try:
        rep = body()
    except Exception:
        store.con.execute("ROLLBACK")
        store._pnum.clear()
        store._pnum.update(snapshot)
        raise
    store.con.execute("COMMIT")
    return rep


def load_gdc(
    store: Store,
    path: Path,
    spec: GdcSpec,
    *,
    release: str,
    data_class: str,
    project: str = "MMRF-COMMPASS",
    expected_patients: int | None = None,
) -> GdcReport:
    """Load one clinical TSV. Load the case-level file first."""
    path = Path(path)
    source = _source(store, project, release, data_class, path.name)
    header, rows = read_tsv(path)
    _check_header(header, spec, path.name)
    if not rows:
        raise LoadError(f"{path.name}: no data rows")
    codes = {c: slug(c, path.name) for c in (*spec.categorical, *spec.numeric)}

    def body() -> GdcReport:
        rep = GdcReport(rows=len(rows))
        loaded: set[tuple[str, str]] = set()
        values: dict[tuple[str, str], str] = {}
        instances: dict[str, int] = {}
        for line, row in enumerate(rows, start=2):
            where = f"{path.name}:{line}"
            pid = _cell(row, spec.id_col)
            if pid is None:
                raise LoadError(f"{where}: missing case id")
            sex = _cell(row, spec.sex_col) if spec.sex_col else None
            if pid not in store._pnum:
                if not spec.creates_patients:
                    raise LoadError(f"{where}: unknown patient {pid!r}")
                num = len(store._pnum) + 1
                store._pnum[pid] = num
                # No birth year: GDC open data has no calendar dates.
                store.con.execute(
                    "INSERT INTO patient_dimension VALUES (?,?,?,?,?)",
                    [
                        num,
                        pid,
                        sex.lower() if sex else None,
                        None,
                        data_class,
                    ],
                )
                rep.patients += 1
            instance = 1
            if spec.repeating:
                instance = instances[pid] = instances.get(pid, 0) + 1
            cells = [(c, None) for c in spec.categorical]
            cells += list(spec.numeric.items())
            if spec.sex_col:
                cells.append((spec.sex_col, "sex"))
            for col, units in cells:
                v = _cell(row, col)
                if v is None:
                    rep.missing_cells += 1
                    continue
                if not spec.repeating:
                    key = v.lower() if units is None or units == "sex" else v
                    prev = values.setdefault((pid, col), key)
                    if prev != key:
                        raise LoadError(
                            f"{where}: {pid!r} has conflicting {col}: {prev!r} vs {key!r}"
                        )
                    if (pid, col) in loaded:
                        continue
                    loaded.add((pid, col))
                if units == "sex":
                    continue
                if units is None:
                    cd = store._concept(
                        spec.prefix, f"{codes[col]}:{slug(v, where)}"
                    )
                    store._fact(pid, None, cd, None, source, instance=instance)
                else:
                    try:
                        num_value = float(v)
                    except ValueError:
                        raise LoadError(
                            f"{where}: {col} is not numeric: {v!r}"
                        ) from None
                    cd = store._concept(spec.prefix, codes[col])
                    store._fact(
                        pid,
                        None,
                        cd,
                        None,
                        source,
                        value=num_value,
                        units=units,
                        instance=instance,
                    )
                rep.facts += 1
        if expected_patients is not None and rep.patients != expected_patients:
            raise LoadError(
                f"{path.name}: loaded {rep.patients} patients, expected {expected_patients}"
            )
        return rep

    return _transaction(store, body)


def load_gene_flags(
    store: Store,
    path: Path,
    *,
    id_col: str,
    gene_col: str,
    assayed: Iterable[str],
    release: str,
    data_class: str,
    project: str = "MMRF-COMMPASS",
    case_id: Callable[[str], str] = lambda s: s,
    prefix: str = "GDCMUT",
) -> GdcReport:
    """One fact per patient and mutated gene from an open masked MAF.

    `assayed` lists the case ids that have open mutation data, taken from the
    GDC sample sheet. Each gets a GDCMUT:_assayed marker, which is the only
    valid denominator for a mutation rate. A patient without the marker is
    unknown, not wild type. Flags pool every sample of a patient.
    """
    path = Path(path)
    source = _source(store, project, release, data_class, path.name)
    header, rows = read_tsv(path)
    absent = sorted({id_col, gene_col} - set(header))
    if absent:
        raise LoadError(f"{path.name}: columns not in file {absent}")
    assayed_ids = sorted(set(assayed))
    if not assayed_ids:
        raise LoadError(
            f"{path.name}: the assayed case list is required and was empty"
        )

    def body() -> GdcReport:
        rep = GdcReport(rows=len(rows))
        marker = store._concept(prefix, ASSAYED)
        for pid in assayed_ids:
            if pid not in store._pnum:
                raise LoadError(
                    f"{path.name}: assayed case {pid!r} is not a loaded patient"
                )
            store._fact(pid, None, marker, None, source)
            rep.facts += 1
        seen: set[tuple[str, str]] = set()
        for line, row in enumerate(rows, start=2):
            where = f"{path.name}:{line}"
            raw, gene = _cell(row, id_col), _cell(row, gene_col)
            if raw is None or gene is None:
                rep.missing_cells += 1
                continue
            if not _GENE.fullmatch(gene):
                raise LoadError(
                    f"{where}: gene symbol {gene!r} is not a valid code"
                )
            pid = case_id(raw)
            if pid not in store._pnum:
                raise LoadError(f"{where}: unknown patient {pid!r}")
            if pid not in set(assayed_ids):
                raise LoadError(
                    f"{where}: {pid!r} has a mutation row but is not in the assayed list"
                )
            if (pid, gene) in seen:
                continue
            seen.add((pid, gene))
            store._fact(pid, None, store._concept(prefix, gene), None, source)
            rep.facts += 1
        return rep

    return _transaction(store, body)
