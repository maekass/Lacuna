"""End-to-end AACT pipeline: connect → schema check → extract → validate → write → verify.

Fail-closed ordering: nothing is written to the snapshot path unless the schema
check and every blocking validation check pass. The validation report is always
written so a failed run can be diagnosed.
"""

from __future__ import annotations

import json
import logging
import os
from contextlib import closing
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from lacuna_ct.aact_db import DB_ERRORS, ConnectionLike, default_connect, redact_dsn
from lacuna_ct.aact_errors import (
    AactConfigError,
    AactExtractionError,
    AactOutputError,
    AactValidationError,
)
from lacuna_ct.aact_extract import (
    AACT_SOURCE,
    ExtractFilters,
    ExtractStats,
    build_export_sql,
    iter_records,
)
from lacuna_ct.aact_schema import DEFAULT_SCHEMA, SchemaReport, inspect_schema, require_schema
from lacuna_ct.aact_validate import ValidationReport, ValidationThresholds, validate_records
from lacuna_ct.fetch_training_data import (
    TrialRecord,
    load_cache_metadata,
    load_cached_records,
    save_records,
    verify_cache_metadata,
    write_cache_metadata,
)

LOGGER = logging.getLogger("lacuna_ct.aact")

REPORT_SCHEMA = "aact-validation-report-v1"
CURSOR_NAME = "lacuna_aact_export"

#: Snapshots owned by other pipelines. The AACT export must never replace them.
PROTECTED_OUTPUT_NAMES: frozenset[str] = frozenset({"cached_training.json", "training_seed.json"})

Connector = Callable[[str], ConnectionLike]


@dataclass(frozen=True)
class PipelineConfig:
    dsn: str
    out_path: Path
    schema: str = DEFAULT_SCHEMA
    filters: ExtractFilters = field(default_factory=ExtractFilters)
    thresholds: ValidationThresholds = field(default_factory=ValidationThresholds)
    batch_size: int = 5_000
    min_studies: int = 1
    progress_every: int = 50_000
    fail_on_warnings: bool = False


@dataclass(frozen=True)
class PipelineResult:
    record_count: int
    snapshot_path: Path
    metadata_path: Path
    report_path: Path
    schema: SchemaReport
    stats: ExtractStats
    validation: ValidationReport


def validation_report_path(snapshot_path: Path) -> Path:
    return snapshot_path.with_name(f"{snapshot_path.stem}.validation.json")


def _check_config(config: PipelineConfig) -> None:
    if not config.dsn.strip():
        raise AactConfigError("A database DSN is required (--dsn or AACT_DATABASE_URL).")
    if config.out_path.name in PROTECTED_OUTPUT_NAMES:
        raise AactConfigError(
            f"Refusing to write the AACT export to protected snapshot {config.out_path.name}."
        )
    if config.out_path.suffix != ".json":
        raise AactConfigError("Output path must end in .json")
    if config.batch_size <= 0 or config.progress_every <= 0:
        raise AactConfigError("batch_size and progress_every must be positive")


def _extract(
    connection: ConnectionLike, config: PipelineConfig
) -> tuple[list[TrialRecord], ExtractStats]:
    sql, params = build_export_sql(schema=config.schema, filters=config.filters)
    stats = ExtractStats()
    records: list[TrialRecord] = []
    # Named (server-side) cursor: the registry is streamed, not buffered by the driver.
    with closing(connection.cursor(name=CURSOR_NAME)) as cursor:
        cursor.itersize = config.batch_size
        cursor.execute(sql, params or None)
        for record in iter_records(cursor, stats):
            records.append(record)
            if stats.records % config.progress_every == 0:
                LOGGER.info("aact.extract.progress records=%d", stats.records)
    return records, stats


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    except OSError as exc:
        raise AactOutputError(f"Could not write {path}: {exc}") from exc


def _write_report(
    path: Path,
    *,
    validation: ValidationReport,
    filters: ExtractFilters,
    schema: SchemaReport | None,
    stats: ExtractStats | None,
    target: str,
) -> None:
    _write_json(
        path,
        {
            "schema": REPORT_SCHEMA,
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
            "source": AACT_SOURCE,
            "target": target,
            "filters": filters.to_dict(),
            "schema_check": schema.to_dict() if schema is not None else None,
            "extract_stats": stats.to_dict() if stats is not None else None,
            "validation": validation.to_dict(),
        },
    )


def _enforce(validation: ValidationReport, *, fail_on_warnings: bool, report_path: Path) -> None:
    for check in validation.warnings:
        LOGGER.warning(
            "aact.validate.warning check=%s observed=%s detail=%s",
            check.name,
            check.observed,
            check.detail,
        )
    for check in validation.errors:
        LOGGER.error(
            "aact.validate.error check=%s observed=%s detail=%s",
            check.name,
            check.observed,
            check.detail,
        )
    failed = [c.name for c in validation.errors]
    if fail_on_warnings:
        failed.extend(c.name for c in validation.warnings)
    if failed:
        raise AactValidationError(
            f"Validation failed ({', '.join(failed)}). No snapshot written. See {report_path}."
        )


def _write_snapshot(
    records: list[TrialRecord], config: PipelineConfig, stats: ExtractStats
) -> Path:
    out = config.out_path
    temporary = out.with_name(out.name + ".tmp")
    try:
        save_records(records, temporary)
        os.replace(temporary, out)
        metadata_path = write_cache_metadata(
            records,
            out,
            source=AACT_SOURCE,
            details={
                "schema": config.schema,
                **config.filters.to_dict(),
                "extract_stats": stats.to_dict(),
                "sampling_frame": "all studies in AACT matching the filters above",
                "label_wh_rule": (
                    "substring match of WH_CONDITION_QUERIES ∪ WH_KEYWORDS on condition names"
                ),
            },
        )
    except OSError as exc:
        raise AactOutputError(f"Could not write snapshot {out}: {exc}") from exc
    finally:
        if temporary.exists():
            temporary.unlink()
    try:
        verify_cache_metadata(load_cached_records(out), out)
    except (ValueError, FileNotFoundError) as exc:
        raise AactOutputError(f"Snapshot failed its own provenance check: {exc}") from exc
    return metadata_path


def run_pipeline(
    config: PipelineConfig,
    *,
    connect: Connector = default_connect,
    db_errors: tuple[type[Exception], ...] = DB_ERRORS,
    as_of_year: int | None = None,
) -> PipelineResult:
    """Run the full export. Raises an ``AactError`` subclass on any anticipated failure."""
    _check_config(config)
    target = redact_dsn(config.dsn)
    LOGGER.info(
        "aact.pipeline.start target=%s schema=%s filters=%s out=%s",
        target,
        config.schema,
        config.filters.to_dict(),
        config.out_path,
    )

    connection = connect(config.dsn)
    try:
        try:
            connection.set_session(readonly=True)
            with closing(connection.cursor()) as cursor:
                schema_report = inspect_schema(cursor, config.schema, min_studies=config.min_studies)
            require_schema(schema_report)
            LOGGER.info(
                "aact.schema.ok schema=%s studies=%s",
                schema_report.schema,
                schema_report.studies_row_count,
            )
            records, stats = _extract(connection, config)
        except db_errors as exc:
            raise AactExtractionError(
                f"Database error during AACT export: {type(exc).__name__}: {exc}"
            ) from exc
    finally:
        connection.close()
    LOGGER.info("aact.extract.done %s", stats.to_dict())

    validation = validate_records(
        records, filters=config.filters, thresholds=config.thresholds, as_of_year=as_of_year
    )
    report_path = validation_report_path(config.out_path)
    _write_report(
        report_path,
        validation=validation,
        filters=config.filters,
        schema=schema_report,
        stats=stats,
        target=target,
    )
    _enforce(validation, fail_on_warnings=config.fail_on_warnings, report_path=report_path)

    metadata_path = _write_snapshot(records, config, stats)
    LOGGER.info(
        "aact.pipeline.done records=%d snapshot=%s metadata=%s report=%s",
        len(records),
        config.out_path,
        metadata_path,
        report_path,
    )
    return PipelineResult(
        record_count=len(records),
        snapshot_path=config.out_path,
        metadata_path=metadata_path,
        report_path=report_path,
        schema=schema_report,
        stats=stats,
        validation=validation,
    )


def validate_snapshot(
    snapshot_path: Path,
    *,
    thresholds: ValidationThresholds | None = None,
    fail_on_warnings: bool = False,
    as_of_year: int | None = None,
) -> ValidationReport:
    """Re-verify provenance and re-run validation on an existing snapshot. No database."""
    try:
        records = load_cached_records(snapshot_path)
        metadata = verify_cache_metadata(records, snapshot_path)
    except (OSError, ValueError, TypeError) as exc:
        raise AactOutputError(f"Cannot load or verify {snapshot_path}: {exc}") from exc
    if metadata.get("source") != AACT_SOURCE:
        raise AactConfigError(
            f"{snapshot_path.name} has source={metadata.get('source')!r}, not {AACT_SOURCE!r}."
        )
    details = load_cache_metadata(snapshot_path).get("details") or {}
    filters = ExtractFilters(
        terminal_only=bool(details.get("terminal_only", False)),
        interventional_only=bool(details.get("interventional_only", False)),
        limit=details.get("limit"),
    )
    validation = validate_records(
        records, filters=filters, thresholds=thresholds, as_of_year=as_of_year
    )
    report_path = validation_report_path(snapshot_path)
    _write_report(
        report_path,
        validation=validation,
        filters=filters,
        schema=None,
        stats=None,
        target="existing snapshot",
    )
    _enforce(validation, fail_on_warnings=fail_on_warnings, report_path=report_path)
    return validation
