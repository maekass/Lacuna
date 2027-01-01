"""WH-02 source integrity only. No automatic rate promotion or claims inference."""

import argparse
import hashlib
import json
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from http.client import HTTPException, IncompleteRead
from urllib.request import urlopen

SOURCES = {
    2026: (157, "8e7df1975a67cb37a13442ce67dc69cdb3dc594769da2d0f05b1cf34abe12494"),
    2027: (167, "eb29c673034265d63f8a8427b5801ecf389373c45c0eed7b67721b86a953e84e"),
}
# January FL99 Medicare PAR cents, no modifier, in procedure order below.
CODES = ("58662", "58740")
BASE = (67763, 86341)
VARIANTS = {
    "rendered_2027_unpinned": (65047, 82802),
    "downloaded_2027": (67496, 85876),
}


def comparisons():
    """Show both observations, never an average or a selected production rate."""
    rows = []
    for variant, amounts in VARIANTS.items():
        for code, old, new in zip(CODES, BASE, amounts, strict=True):
            pct = (Decimal(new - old) * 100 / old).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            rows.append(dict(variant=variant, code=code, jan_2026_cents=old,
                             jan_2027_cents=new, change_pct=str(pct)))
    return rows


def fetch_pdf(url):
    with urlopen(url, timeout=30) as response:
        length = response.headers.get("Content-Length")
        data = response.read(16_000_001)
        if length is not None and len(data) < int(length):
            raise IncompleteRead(data)
    if len(data) > 16_000_000 or not data.startswith(b"%PDF-") or b"%%EOF" not in data[-1024:]:
        raise ValueError("Unexpected response")
    return data


def report(fetch=None):
    sources = []
    for year, (page, expected) in SOURCES.items():
        url = f"https://medicare.fcso.com/data/fees/{year}/mpfsdb-fl99-jan-{year}.pdf"
        row = dict(url=url, page=page, expected_sha256=expected, status="not_checked")
        if fetch is not None:
            # Retry transport failures once. Never retry a valid but changed file.
            row["errors"] = []
            for attempt in (1, 2):
                row["attempts"] = attempt
                try:
                    digest = hashlib.sha256(fetch(url)).hexdigest()
                except (HTTPException, OSError, ValueError) as exc:
                    row["status"] = "unavailable"
                    row["errors"].append(type(exc).__name__)
                    if isinstance(exc, ValueError):
                        break
                    continue
                row.update(observed_sha256=digest,
                           status="match" if digest == expected else "changed")
                break
        sources.append(row)
    return dict(checked_utc=datetime.now(timezone.utc).isoformat(),
                disposition="withheld_conflicting_versions",
                sources=sources, historical_observations=comparisons())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--probe", action="store_true")
    args = parser.parse_args()
    result = report(fetch_pdf if args.probe else None)
    print(json.dumps(result, indent=2))
    if args.probe and any(s["status"] != "match" for s in result["sources"]):
        raise SystemExit(1)
