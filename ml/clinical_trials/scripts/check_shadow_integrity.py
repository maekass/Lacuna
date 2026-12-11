#!/usr/bin/env python3
"""Verify the completion shadow log hash chain. Exit 1 if a line was edited.

Does not fetch ClinicalTrials.gov and does not score predictions.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from lacuna_ct.shadow_log import ShadowLogError, verify_log

DEFAULT_LOG = Path("ml/clinical_trials/shadow/completion_predictions.jsonl")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--log", type=Path, default=DEFAULT_LOG)
    args = parser.parse_args(argv)
    try:
        count = verify_log(args.log)
    except ShadowLogError as exc:
        print(f"shadow log integrity failed: {exc}", file=sys.stderr)
        return 1
    print(f"shadow log verified records={count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
