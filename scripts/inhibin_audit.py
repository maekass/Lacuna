"""WH-01 paired assay audit. Accept only a complete aggregate table on stdin."""

import csv
import itertools
import json
import math
import re
import sys

HEADER = ["claims", "lab", "reference", "count"]
CELLS = tuple(itertools.product("01", "01?", "01?"))
MARGIN = 0.05  # Proposed absolute improvement, protocol v1.0


def read_table(stream):
    """Require explicit zeros. Missing or suppressed cells are not zero."""
    reader = csv.reader(stream, strict=True)
    if next(reader, None) != HEADER:
        raise ValueError("expected " + ",".join(HEADER))
    table = {}
    for row in reader:
        key = tuple(row[:3])
        if len(row) != 4 or key not in CELLS or key in table:
            raise ValueError("invalid or repeated cell")
        if not re.fullmatch(r"0|[1-9][0-9]{0,11}", row[3]):
            raise ValueError("expected a nonnegative integer count")
        table[key] = int(row[3])
    if len(table) != len(CELLS) or not sum(table.values()):
        raise ValueError("require 18 explicit cells and a nonempty cohort")
    return table


def _ratio(num, den):
    return num / den if den else None


def _metrics(counts):
    tp, fp, fn, tn = (counts[k] for k in ("11", "10", "01", "00"))
    return {
        "tp": tp, "fp": fp, "fn": fn, "tn": tn,
        "sensitivity": _ratio(tp, tp + fn),
        "specificity": _ratio(tn, tn + fp),
        "ppv": _ratio(tp, tp + fp),
        "error": _ratio(fp + fn, tp + fp + fn + tn),
    }


def analyze(stream):
    """Bound the full-cohort reduction in error, even under selective verification."""
    table = read_table(stream)
    n = sum(table.values())
    matrices = {name: dict.fromkeys(("11", "10", "01", "00"), 0)
                for name in ("code_only", "claims", "linked")}
    wins = losses = uncertain = missing = unverified = 0
    for (claims, lab, ref), count in table.items():
        linked = claims if lab == "?" else lab
        if lab == "?":
            missing += count
        if ref == "?":
            unverified += count
            # When predictions agree, both incur the same loss under either truth.
            if claims != linked:
                uncertain += count
            continue
        for name, prediction in (("code_only", "1"), ("claims", claims), ("linked", linked)):
            matrices[name][prediction + ref] += count
        if claims != linked:
            if linked == ref:
                wins += count
            else:
                losses += count

    low = (wins - losses - uncertain) / n
    high = (wins - losses + uncertain) / n
    # Each independent patient's paired loss difference is in [-1, 1].
    radius = math.sqrt(2 * math.log(40) / n)
    lower, upper = max(-1, low - radius), min(1, high + radius)
    decision = "inconclusive"
    if not all(matrices["code_only"][k] for k in ("11", "10")):
        decision = "insufficient_reference_classes"
    elif lower > MARGIN:
        decision = "above_margin"
    elif upper < MARGIN:
        decision = "below_margin"
    return {
        "protocol": "WH-01/v1.0", "patients": n, "missing_lab": missing,
        "unverified": unverified, "linked_wins": wins, "linked_losses": losses,
        "unverified_disagreements": uncertain,
        "verified_only": {k: _metrics(v) for k, v in matrices.items()},
        "error_reduction_bounds": [low, high],
        "confidence_envelope_95": [lower, upper],
        "margin": MARGIN, "assay_identification_only": decision,
    }


def main():
    """Print a blank template or evaluate a private aggregate stream locally."""
    if sys.argv[1:] == ["--template"]:
        writer = csv.writer(sys.stdout, lineterminator="\n")
        writer.writerow(HEADER)
        writer.writerows((*key, "") for key in CELLS)
        return
    if sys.argv[1:]:
        raise SystemExit("usage: python3 scripts/inhibin_audit.py [--template]")
    try:
        report = analyze(sys.stdin)
    except (ValueError, csv.Error):
        raise SystemExit("Invalid aggregate table. Check WH-01 input requirements.") from None
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
