"""Offline checks for the Florida schedule conflict."""

import hashlib
import unittest
from unittest.mock import patch

from scripts import fl99_fee_watch as watch


class FeeWatchTests(unittest.TestCase):
    def test_distinct_scenarios(self):
        rows = watch.comparisons()
        self.assertEqual([r["change_pct"] for r in rows],
                         ["-4.01", "-4.10", "-0.39", "-0.54"])
        self.assertEqual(len({(r["variant"], r["code"]) for r in rows}), 4)
        self.assertEqual([r["status"] for r in watch.report()["sources"]],
                         ["not_checked", "not_checked"])

    def test_matching_bytes_do_not_resolve_conflict(self):
        with patch.object(watch, "SOURCES", {2027: (167, hashlib.sha256(b"x").hexdigest())}):
            data = watch.report(lambda url: b"x")
        self.assertEqual(data["sources"][0]["status"], "match")
        self.assertEqual(data["disposition"], "withheld_conflicting_versions")

    def test_failure_does_not_mask_other_change(self):
        def fetch(url):
            if "/2026/" in url:
                raise TimeoutError()
            return b"changed"

        data = watch.report(fetch)
        self.assertEqual([r["status"] for r in data["sources"]], ["unavailable", "changed"])
        self.assertEqual(data["disposition"], "withheld_conflicting_versions")
