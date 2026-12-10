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
    AactSchemaError,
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
    cache_metadata_path,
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

#: Trees this export must never write into, whatever the file name.
_PROTECTED_DIRECTORY_PARTS: tuple[tuple[str, ...], ...] = (
    ("src", "data", "ml"),
    ("services", "python-api", "model_registry"),
)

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


def _output_is_protected(path: Path) -> bool:
    if path.name in PROTECTED_OUTPUT_NAMES:
        return True
    parts = path.resolve().parts
    for marker in _PROTECTED_DIRECTORY_PARTS:
        width = len(marker)
        for index in range(len(parts) - width + 1):
            if tuple(parts[index : index + width]) == marker:
                return True
    return False


def _check_config(config: PipelineConfig) -> None:
    if not config.dsn.strip():
        raise AactConfigError("A database DSN is required (--dsn or AACT_DATABASE_URL).")
    if _output_is_protected(config.out_path):
        raise AactConfigError(
            f"Refusing to write the AACT export to protected path {config.out_path}."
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


def _write_failure_report(
    config: PipelineConfig,
    *,
    target: str,
    schema: SchemaReport | None,
    error: str,
) -> None:
    """Replace any previous report so a failed run cannot look like the last success."""
    try:
        _write_json(
            validation_report_path(config.out_path),
            {
                "schema": REPORT_SCHEMA,
                "generated_at_utc": datetime.now(timezone.utc).isoformat(),
                "source": AACT_SOURCE,
                "target": target,
                "filters": config.filters.to_dict(),
                "schema_check": schema.to_dict() if schema is not None else None,
                "extract_stats": None,
                "validation": None,
                "error": error,
            },
        )
    except AactOutputError as exc:
        LOGGER.error("aact.report.failed message=%s", exc)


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


def _discard(path: Path | None) -> None:
    if path is not None and path.exists():
        path.unlink()


def _write_snapshot(
    records: list[TrialRecord], config: PipelineConfig, stats: ExtractStats
) -> Path:
    """Stage the snapshot and sidecar, verify them, then publish both together.

    A failure after the previous pair has been moved aside puts that pair back.
    The previous snapshot is never left next to a missing or stale sidecar.
    """
    out = config.out_path
    temporary = out.with_name(out.name + ".tmp")
    metadata_path = cache_metadata_path(out)
    snapshot_backup = out.with_name(out.name + ".bak")
    metadata_backup = metadata_path.with_name(metadata_path.name + ".bak")
    had_snapshot = out.is_file()
    had_metadata = metadata_path.is_file()
    staged_meta: Path | None = None
    moved_snapshot = False
    moved_metadata = False
    published_snapshot = False
    published_metadata = False
    published = False

    def rollback() -> None:
        if published_metadata:
            _discard(metadata_path)
        if published_snapshot:
            _discard(out)
        if moved_snapshot and snapshot_backup.exists():
            os.replace(snapshot_backup, out)
        if moved_metadata and metadata_backup.exists():
            os.replace(metadata_backup, metadata_path)

    try:
        save_records(records, temporary)
        staged_meta = write_cache_metadata(
            records,
            temporary,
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
        payload = json.loads(staged_meta.read_text(encoding="utf-8"))
        payload["snapshot_file"] = out.name
        staged_meta.write_text(
            json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8"
        )
        verify_cache_metadata(load_cached_records(temporary), temporary)
        if had_snapshot:
            os.replace(out, snapshot_backup)
            moved_snapshot = True
        if had_metadata:
            os.replace(metadata_path, metadata_backup)
            moved_metadata = True
        os.replace(temporary, out)
        published_snapshot = True
        os.replace(staged_meta, metadata_path)
        published_metadata = True
        verify_cache_metadata(load_cached_records(out), out)
        published = True
    except (OSError, ValueError) as exc:
        rollback()
        if isinstance(exc, ValueError):
            raise AactOutputError(f"Snapshot failed its own provenance check: {exc}") from exc
        raise AactOutputError(f"Could not write snapshot {out}: {exc}") from exc
    except Exception:
        rollback()
        raise
    finally:
        _discard(temporary)
        if staged_meta is not None and staged_meta != metadata_path:
            _discard(staged_meta)
        if published:
            _discard(snapshot_backup)
            _discard(metadata_backup)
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
    schema_report: SchemaReport | None = None
    try:
        try:
            connection.set_session(readonly=True)
            with closing(connection.cursor()) as cursor:
                schema_report = inspect_schema(
                    cursor, config.schema, min_studies=config.min_studies
                )
            require_schema(schema_report)
            LOGGER.info(
                "aact.schema.ok schema=%s studies=%s",
                schema_report.schema,
                schema_report.studies_row_count,
            )
            records, stats = _extract(connection, config)
        except AactSchemaError as exc:
            _write_failure_report(config, target=target, schema=schema_report, error=str(exc))
            raise
        except AactExtractionError as exc:
            _write_failure_report(config, target=target, schema=schema_report, error=str(exc))
            raise
        except db_errors as exc:
            _write_failure_report(
                config, target=target, schema=schema_report, error=type(exc).__name__
            )
            raise AactExtractionError(
                f"Database error during AACT export ({type(exc).__name__})"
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
