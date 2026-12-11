"""Scratch summarizer stays out of the completion registry."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from lacuna_ct.summarizer_finetune import (
    SummarizerPromotionError,
    compare_holdout,
    registry_copy_allowed,
    write_scratch,
)


def rows() -> list[dict[str, str]]:
    base = [
        ("fertility", "recruiting"),
        ("menopause", "completed"),
        ("endometriosis", "terminated"),
        ("lactation", "withdrawn"),
    ]
    built: list[dict[str, str]] = []
    for _copy in range(2):
        for condition, status in base:
            text = f"{condition} {status} note"
            summary = f"{condition} {status}"
            built.append({
                "instruction": "summarize",
                "input": text,
                "output": summary,
            })
    return built


class SummarizerFinetuneTest(unittest.TestCase):
    def test_holdout_beats_the_constant_template(self) -> None:
        _copyable, report = compare_holdout(rows(), holdout_fraction=0.25)
        self.assertGreater(report.model_f1, report.baseline_f1)
        self.assertTrue(report.passed)

    def test_completion_registry_copy_is_refused(self) -> None:
        destination = Path(
            "services/python-api/model_registry/completion/summarizer"
        )
        self.assertFalse(registry_copy_allowed(destination))
        copyable, report = compare_holdout(rows())
        self.assertTrue(report.passed)
        with self.assertRaises(SummarizerPromotionError):
            write_scratch(destination, copyable, report)

    def test_scratch_write_requires_the_summary_gate(self) -> None:
        copyable, report = compare_holdout(rows())
        failed = type(report)(
            model_f1=report.baseline_f1,
            baseline_f1=report.baseline_f1,
            n_holdout=report.n_holdout,
        )
        with tempfile.TemporaryDirectory() as tmp:
            scratch = Path(tmp) / "summarizer-scratch"
            with self.assertRaises(SummarizerPromotionError):
                write_scratch(scratch, copyable, failed)
            written = write_scratch(scratch, copyable, report)
            self.assertTrue(written.is_file())
            self.assertNotIn("model_registry", written.parts)


if __name__ == "__main__":
    unittest.main()
