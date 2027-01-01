"""Arithmetic fixtures only. No study observations."""

import io
import itertools
import unittest
import subprocess
import sys

from scripts.inhibin_audit import CELLS, analyze


def csv_text(**counts):
    return "claims,lab,reference,count\n" + "".join(
        f"{a},{b},{c},{counts.get(a+b+c, 0)}\n" for a, b, c in CELLS
    )


def run(counts):
    return analyze(io.StringIO(csv_text(**counts)))


class InhibinAuditTests(unittest.TestCase):
    def test_paired_gain_and_missing_lab_fallback(self):
        report = run({"011": 4, "101": 1, "0?1": 2, "1?0": 3})
        self.assertEqual(report["missing_lab"], 5)
        self.assertEqual(report["error_reduction_bounds"], [0.3, 0.3])
        results = report["verified_only"]
        self.assertEqual(results["claims"]["error"], 0.9)
        self.assertEqual(results["linked"]["error"], 0.6)
        self.assertEqual(results["code_only"]["ppv"], 0.7)
        self.assertEqual(report["assay_identification_only"], "inconclusive")

    def test_bounds_equal_extrema_over_all_reference_completions(self):
        unknown = ["01", "10", "11", "0?"]
        observed = {"011": 1, "000": 2}
        partial = run({**observed, **{pair + "?": 1 for pair in unknown}})
        gains = []
        for refs in itertools.product("01", repeat=len(unknown)):
            completed = observed.copy()
            for pair, ref in zip(unknown, refs):
                key = pair + ref
                completed[key] = completed.get(key, 0) + 1
            metrics = run(completed)["verified_only"]
            gains.append(metrics["claims"]["error"] - metrics["linked"]["error"])
        low, high = partial["error_reduction_bounds"]
        self.assertAlmostEqual(low, min(gains))
        self.assertAlmostEqual(high, max(gains))
        self.assertEqual(partial["unverified"], 4)
        self.assertEqual(partial["unverified_disagreements"], 2)

    def test_can_reject_or_support_gain_and_preserve_uncertainty(self):
        for key, expected in [
            ("011", "above_margin"), ("010", "below_margin"),
            ("01?", "inconclusive"), ("1?1", "below_margin"),
        ]:
            with self.subTest(cell=key):
                report = run({"000": 5000, "111": 5000, key: 10000})
                self.assertEqual(report["assay_identification_only"], expected)

    def test_no_reference_or_only_one_class(self):
        for counts in ({"01?": 10000}, {"011": 10000}):
            report = run(counts)
            self.assertIsNone(report["verified_only"]["claims"]["ppv"])
            self.assertEqual(report["assay_identification_only"],
                             "insufficient_reference_classes")

    def test_invalid_aggregate_tables_fail_closed(self):
        valid = csv_text(**{"111": 1})
        for bad in [
            csv_text(), valid + "0,0,0,0\n", valid.replace("0,0,0,0\n", ""),
            valid.replace("count", "patient"), valid.replace("0,0,0,0", "2,0,0,1"),
            *(valid.replace("0,0,0,0", "0,0,0," + value)
              for value in ("-1", "1.5", "NA", "", "1,extra")),
        ]:
            with self.assertRaises(ValueError):
                analyze(io.StringIO(bad))

    def test_cli_blank_template_is_not_data(self):
        cmd = [sys.executable, "-m", "scripts.inhibin_audit"]
        template = subprocess.check_output(cmd + ["--template"], text=True)
        self.assertEqual(len(template.splitlines()), 19)
        result = subprocess.run(cmd, input=template, text=True, capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")
        self.assertIn("Invalid aggregate table", result.stderr)
