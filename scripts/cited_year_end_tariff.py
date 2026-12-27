"""Reproducible one-year illustrative tariff stress; not company valuations."""
import argparse
import csv
import json
import math
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/cited-year-end-2026/tariff_assumptions.json"
LABEL = "illustrative_scenario_not_empirical_effect"


def validate_inputs(p):
    if p["label"] != LABEL or not 1000 <= p["draws"] <= 100000:
        raise ValueError("invalid scenario label or draw count")
    if not (0 < p["baseline_cogs"] < p["baseline_revenue"]):
        raise ValueError("invalid COGS")
    if not 0 <= p["fixed_operating_cost"] < p["baseline_revenue"] - p["baseline_cogs"]:
        raise ValueError("positive baseline EBITDA required")
    if p["illustrative_ebitda_multiple"] <= 0:
        raise ValueError("positive mechanical multiple required")
    if len({s["name"] for s in p["tariff_scenarios"]}) != len(p["tariff_scenarios"]):
        raise ValueError("duplicate scenarios")
    if {s["rate"] for s in p["tariff_scenarios"]} != {0, .15, .20, 1.0}:
        raise ValueError("unreviewed policy scenario rates")
    def tri(v, high):
        if len(v) != 3 or not 0 <= v[0] <= v[1] <= v[2] <= high:
            raise ValueError("invalid triangular range")
    tri(p["duty_pass_through_fraction"], 1)
    tri(p["price_elasticity_magnitude"], 10)
    for a in p["archetypes"]:
        tri(a["customs_value_share_of_cogs"], 1)


def outcome(revenue, cogs, fixed, share, rate, pass_through, elasticity):
    """Duties on pre-duty customs value; volume responds to price change."""
    duty = cogs * share * rate
    price_change = pass_through * duty / revenue
    volume = (1 + price_change) ** (-elasticity)
    net_revenue = (revenue + pass_through * duty) * volume
    net_cogs = (cogs + duty) * volume
    return net_revenue - net_cogs - fixed


def quantile(values, p):
    a = sorted(values)
    i = (len(a) - 1) * p
    lo = math.floor(i)
    hi = math.ceil(i)
    return a[lo] + (a[hi] - a[lo]) * (i - lo)


def simulate(p):
    validate_inputs(p)
    r, c, f = (p[k] for k in ("baseline_revenue", "baseline_cogs", "fixed_operating_cost"))
    baseline = r - c - f
    rows = []
    def draw(rng, bounds):
        return rng.triangular(bounds[0], bounds[2], bounds[1])
    for a in p["archetypes"]:
        rng = random.Random(p["seed"])
        # Common draws across regimes for conditional like-for-like comparison.
        draws = [
            (draw(rng, a["customs_value_share_of_cogs"]),
             draw(rng, p["duty_pass_through_fraction"]),
             draw(rng, p["price_elasticity_magnitude"]))
            for _ in range(p["draws"])
        ]
        for s in p["tariff_scenarios"]:
            deltas = [outcome(r, c, f, share, s["rate"], pt, el) - baseline
                      for share, pt, el in draws]
            row = {"label": LABEL, "archetype": a["name"], "scenario": s["name"],
                   "conditional_tariff_rate": s["rate"], "draws": len(deltas),
                   "baseline_ebitda_usd_m": baseline}
            for q in (.05, .50, .95):
                val = quantile(deltas, q)
                label = f"p{int(q * 100):02d}"
                row[f"delta_ebitda_{label}_usd_m"] = round(val, 4)
                row[f"mechanical_ev_delta_{label}_usd_m"] = round(val * p["illustrative_ebitda_multiple"], 4)
            row["simulated_fraction_ebitda_negative"] = round(sum(baseline+d < 0 for d in deltas)/len(deltas), 6)
            rows.append(row)
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", type=Path, default=INPUT)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    rows = simulate(json.loads(args.input.read_text()))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w", newline="") as f:
        output = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        output.writeheader()
        output.writerows(rows)
    print(f"Wrote {len(rows)} conditional scenario rows to {args.out}")


if __name__ == "__main__":
    main()
