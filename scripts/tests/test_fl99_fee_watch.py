"""Offline checks for the Florida schedule conflict."""

import hashlib
import unittest
from http.client import IncompleteRead
from unittest.mock import Mock, patch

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

    def test_interrupted_download_preserves_report_and_next_source(self):
        fetch = Mock(side_effect=[IncompleteRead(b""), TimeoutError(), b"changed"])
        first, second = watch.report(fetch)["sources"]
        self.assertEqual(first["status"], "unavailable")
        self.assertEqual(first["errors"], ["IncompleteRead", "TimeoutError"])
        self.assertEqual(second["status"], "changed")
        self.assertEqual(second["attempts"], 1)

    def test_recovery_records_first_failure(self):
        with patch.object(watch, "SOURCES", {2027: (167, hashlib.sha256(b"x").hexdigest())}):
            data = watch.report(Mock(side_effect=[TimeoutError(), b"x"]))
        source = data["sources"][0]
        self.assertEqual(source["status"], "match")
        self.assertEqual(source["attempts"], 2)
        self.assertEqual(source["errors"], ["TimeoutError"])
        self.assertEqual(data["disposition"], "withheld_conflicting_versions")

    def test_partial_pdf_is_not_source_drift(self):
        with patch.object(watch, "urlopen") as opener:
            response = opener.return_value.__enter__.return_value
            response.headers = {"Content-Length": "200"}
            response.read.return_value = b"%PDF-truncated"
            with self.assertRaises(IncompleteRead):
                watch.fetch_pdf("unused")
            response.headers = {}
            with self.assertRaises(ValueError):
                watch.fetch_pdf("unused")
