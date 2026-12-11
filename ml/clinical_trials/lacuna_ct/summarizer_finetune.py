"""Scratch trainer for the trial-summary corpus.

The corpus restates trial status. It is not a completion model. This module
never copies weights into a model registry, including
services/python-api/model_registry/completion.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

TOKEN = re.compile(r"[a-z0-9]+")


class SummarizerPromotionError(Exception):
    """The scratch trainer refused a write."""


def tokens(text: str) -> set[str]:
    return set(TOKEN.findall(text.lower()))


def token_f1(predicted: set[str], gold: set[str]) -> float:
    if not predicted and not gold:
        return 1.0
    if not predicted or not gold:
        return 0.0
    overlap = len(predicted & gold)
    precision = overlap / len(predicted)
    recall = overlap / len(gold)
    if precision + recall == 0:
        return 0.0
    return 2 * precision * recall / (precision + recall)


@dataclass(frozen=True)
class SummaryHoldout:
    model_f1: float
    baseline_f1: float
    n_holdout: int

    @property
    def passed(self) -> bool:
        return self.n_holdout > 0 and self.model_f1 > self.baseline_f1


def registry_copy_allowed(destination: Path) -> bool:
    """A summarizer does not replace the completion champion."""
    return "model_registry" not in Path(destination).parts


def train_copy_tokens(rows: list[dict[str, str]]) -> set[str]:
    learned: set[str] = set()
    for row in rows:
        learned |= tokens(row.get("input", "")) & tokens(row.get("output", ""))
    return learned


def predict_summary(copyable: set[str], row: dict[str, str]) -> set[str]:
    return tokens(row.get("input", "")) & copyable


def baseline_summary(train_rows: list[dict[str, str]]) -> set[str]:
    """Tokens present in every training summary. The constant template."""
    if not train_rows:
        return set()
    common = tokens(train_rows[0].get("output", ""))
    for row in train_rows[1:]:
        common &= tokens(row.get("output", ""))
    return common


def compare_holdout(
    rows: list[dict[str, str]],
    *,
    holdout_fraction: float = 0.25,
) -> tuple[set[str], SummaryHoldout]:
    if len(rows) < 4:
        raise SummarizerPromotionError("need at least 4 corpus rows")
    holdout_n = max(1, int(len(rows) * holdout_fraction))
    train_rows = rows[:-holdout_n]
    holdout_rows = rows[-holdout_n:]
    copyable = train_copy_tokens(train_rows)
    constant = baseline_summary(train_rows)
    model_scores = [
        token_f1(predict_summary(copyable, row), tokens(row.get("output", "")))
        for row in holdout_rows
    ]
    baseline_scores = [
        token_f1(constant, tokens(row.get("output", "")))
        for row in holdout_rows
    ]
    report = SummaryHoldout(
        model_f1=sum(model_scores) / len(model_scores),
        baseline_f1=sum(baseline_scores) / len(baseline_scores),
        n_holdout=len(holdout_rows),
    )
    return copyable, report


def may_write_scratch(destination: Path, report: SummaryHoldout) -> bool:
    return report.passed and registry_copy_allowed(destination)


def write_scratch(
    destination: Path,
    copyable: set[str],
    report: SummaryHoldout,
) -> Path:
    if "model_registry" in Path(destination).parts:
        raise SummarizerPromotionError(
            "refusing to copy a summarizer into a model registry"
        )
    if not report.passed:
        raise SummarizerPromotionError(
            "holdout did not beat the training-token baseline"
        )
    destination.mkdir(parents=True, exist_ok=True)
    target = destination / "summarizer-scratch.json"
    target.write_text(
        json.dumps(
            {
                "task": "trial-summary",
                "serves_completion": False,
                "copyable_tokens": sorted(copyable),
                "model_f1": report.model_f1,
                "baseline_f1": report.baseline_f1,
                "n_holdout": report.n_holdout,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    return target
