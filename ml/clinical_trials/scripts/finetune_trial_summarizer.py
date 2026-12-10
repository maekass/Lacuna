#!/usr/bin/env python3
"""Train a scratch trial summarizer from llm_corpus.jsonl.

Writes under ml/clinical_trials/output/summarizer-scratch when the holdout
beats a constant training-token baseline. Refuses every model_registry path.
Does not replace the served completion champion.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from lacuna_ct.summarizer_finetune import (
    SummarizerPromotionError,
    compare_holdout,
    write_scratch,
)

DEFAULT_CORPUS = Path("ml/clinical_trials/data/llm_corpus.jsonl")
DEFAULT_SCRATCH = Path("ml/clinical_trials/output/summarizer-scratch")


def load_rows(path: Path) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        parsed = json.loads(line)
        if not isinstance(parsed, dict):
            continue
        rows.append({key: str(parsed.get(key, "")) for key in ("instruction", "input", "output")})
    return rows


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus", type=Path, default=DEFAULT_CORPUS)
    parser.add_argument("--scratch", type=Path, default=DEFAULT_SCRATCH)
    parser.add_argument(
        "--registry",
        type=Path,
        default=None,
        help="Rejected. The summarizer is not a completion model.",
    )
    args = parser.parse_args(argv)
    if args.registry is not None:
        print(
            "refusing to copy a summarizer into a model registry",
            file=sys.stderr,
        )
        return 1
    if not args.corpus.is_file():
        print(f"corpus missing at {args.corpus}; scratch trainer did not run")
        return 0
    try:
        copyable, report = compare_holdout(load_rows(args.corpus))
        if report.passed:
            written = write_scratch(args.scratch, copyable, report)
            print(f"wrote {written}")
        else:
            print("holdout did not beat the training-token baseline; scratch not written")
        print(
            f"model_f1={report.model_f1:.4f} baseline_f1={report.baseline_f1:.4f} "
            f"n_holdout={report.n_holdout}"
        )
    except SummarizerPromotionError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
