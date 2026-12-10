#!/usr/bin/env python3
"""
AACT → Lacuna training snapshot: schema check, full-registry export, validation.

Writes three files next to each other (all gitignored):
  aact_training.json              snapshot
  aact_training.meta.json         provenance sidecar the production trainer verifies
  aact_training.validation.json   schema check, extract stats and validation results

Requires: pip install psycopg2-binary

Usage:
  npm run ml:ct:aact:export -- --limit 2000 --min-labeled 1     # smoke test
  npm run ml:ct:aact:export -- --terminal-only --interventional-only --min-studies 500000
  npm run ml:ct:aact:export -- --validate-only                  # re-check an existing snapshot

Exit codes: 0 ok · 2 config · 3 connection · 4 schema · 5 extraction · 6 validation · 7 output
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
from dataclasses import replace
from pathlib import Path

from lacuna_ct.aact_errors import AactError
from lacuna_ct.aact_extract import ExtractFilters
from lacuna_ct.aact_pipeline import PipelineConfig, run_pipeline, validate_snapshot
from lacuna_ct.aact_schema import DEFAULT_SCHEMA
from lacuna_ct.aact_validate import ValidationThresholds

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_OUT = ROOT / "ml/clinical_trials/data/aact_training.json"
DEFAULT_DSN = "postgresql://lacuna:lacuna@localhost:5432/aact"  # local docker compose only

LOGGER = logging.getLogger("lacuna_ct.aact.cli")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Export and validate an AACT training snapshot")
    parser.add_argument("--dsn", default=os.environ.get("AACT_DATABASE_URL", DEFAULT_DSN))
    parser.add_argument("--schema", default=DEFAULT_SCHEMA)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument(
        "--terminal-only",
        action="store_true",
        help="Only COMPLETED / TERMINATED / WITHDRAWN / SUSPENDED (rows with a completion label)",
    )
    parser.add_argument("--interventional-only", action="store_true")
    parser.add_argument("--limit", type=int, default=None, help="Row cap for smoke tests")
    parser.add_argument("--batch-size", type=int, default=5_000)
    parser.add_argument(
        "--min-studies",
        type=int,
        default=1,
        help="Fail the schema check if studies has fewer rows (use ~500000 for a full load)",
    )
    parser.add_argument("--min-labeled", type=int, default=ValidationThresholds().min_labeled)
    parser.add_argument("--fail-on-warnings", action="store_true")
    parser.add_argument(
        "--validate-only",
        action="store_true",
        help="Skip the database; re-verify and re-validate the snapshot at --out",
    )
    parser.add_argument("--log-level", default="INFO", choices=["DEBUG", "INFO", "WARNING", "ERROR"])
    parser.add_argument("--log-file", type=Path, default=None)
    return parser


def configure_logging(level: str, log_file: Path | None) -> None:
    handlers: list[logging.Handler] = [logging.StreamHandler(sys.stderr)]
    if log_file is not None:
        log_file.parent.mkdir(parents=True, exist_ok=True)
        handlers.append(logging.FileHandler(log_file, encoding="utf-8"))
    logging.basicConfig(
        level=getattr(logging, level),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
        handlers=handlers,
        force=True,
    )


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    configure_logging(args.log_level, args.log_file)
    try:
        thresholds = replace(ValidationThresholds(), min_labeled=args.min_labeled)
        if args.validate_only:
            validation = validate_snapshot(
                args.out, thresholds=thresholds, fail_on_warnings=args.fail_on_warnings
            )
            summary = {"mode": "validate-only", "snapshot": str(args.out), **validation.summary}
        else:
            result = run_pipeline(
                PipelineConfig(
                    dsn=args.dsn,
                    out_path=args.out,
                    schema=args.schema,
                    filters=ExtractFilters(
                        terminal_only=args.terminal_only,
                        interventional_only=args.interventional_only,
                        limit=args.limit,
                    ),
                    thresholds=thresholds,
                    batch_size=args.batch_size,
                    min_studies=args.min_studies,
                    fail_on_warnings=args.fail_on_warnings,
                )
            )
            summary = {
                "mode": "export",
                "snapshot": str(result.snapshot_path),
                "metadata": str(result.metadata_path),
                "report": str(result.report_path),
                "warnings": [c.name for c in result.validation.warnings],
                **result.validation.summary,
            }
    except AactError as exc:
        LOGGER.error("aact.pipeline.failed type=%s message=%s", type(exc).__name__, exc)
        return exc.exit_code
    print(json.dumps(summary, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
