import copy
import csv
import json
import unittest

from cited_year_end_evidence import DIR, DATA, validate, allowed_url
from cited_year_end_tariff import INPUT, simulate, outcome


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.ledger = json.loads((DIR/"evidence.json").read_text())
        self.dataset = json.loads(DATA.read_text())
        with (DIR/"precision_deal_candidates.csv").open(newline="") as f:
            self.csv = list(csv.DictReader(f))

    def test_checked_in_evidence_valid(self):
        self.assertEqual(len(validate(self.ledger,self.dataset,self.csv)),16)

    def test_approval_is_never_inferred(self):
        self.ledger["records"][0]["review_status"] = "approved"
        with self.assertRaises(ValueError):
            validate(self.ledger,self.dataset,self.csv)

    def test_future_date_rejected(self):
        self.ledger["records"][1]["closed_date"] = "2030-01-01"
        with self.assertRaises(ValueError):
            validate(self.ledger,self.dataset,self.csv)

    def test_consumer_candidate_not_admissible(self):
        row = self.csv[0].copy()
        row["target_name"] = "Flo"
        with self.assertRaises(ValueError):
            validate(self.ledger,self.dataset,self.csv+[row])

    def test_missing_trial_id_rejected(self):
        self.ledger["records"][2]["clinical"]["trial_id"] = "unknown"
        with self.assertRaises(ValueError):
            validate(self.ledger,self.dataset,self.csv)

    def test_scope_and_no_diagnostic_phase(self):
        self.ledger["records"][1]["clinical"]["trial_phase"] = ["PHASE3"]
        with self.assertRaises(ValueError):
            validate(self.ledger,self.dataset,self.csv)

    def test_redirect_allowlist(self):
        for u in ["http://www.hologic.com", "https://www.hologic.com.evil.test",
                  "https://127.0.0.1", "https://user@www.hologic.com"]:
            self.assertFalse(allowed_url(u))
        self.assertTrue(allowed_url("https://www.hologic.com/about"))

    def test_undisclosed_not_zero(self):
        self.assertEqual(self.csv[0]["deal_value_millions"], "")
        self.assertEqual(self.csv[0]["closed_date"], "")


class TariffTests(unittest.TestCase):
    def setUp(self):
        self.p = json.loads(INPUT.read_text())

    def test_duty_applies_to_customs_value(self):
        self.assertEqual(outcome(100,30,45,.5,1,0,0),10)
        self.assertEqual(outcome(100,30,45,.5,0,0,0),25)

    def test_full_pass_through_zero_elasticity(self):
        self.assertEqual(outcome(100,30,45,.5,1,1,0),25)

    def test_determinism_and_quantiles(self):
        a = simulate(self.p)
        self.assertEqual(a,simulate(self.p))
        for row in a:
            self.assertLessEqual(row["delta_ebitda_p05_usd_m"],row["delta_ebitda_p50_usd_m"])
            self.assertLessEqual(row["delta_ebitda_p50_usd_m"],row["delta_ebitda_p95_usd_m"])
            if row["conditional_tariff_rate"] == 0:
                self.assertEqual(row["delta_ebitda_p50_usd_m"],0)

    def test_unsupported_tariff_rejected(self):
        p = copy.deepcopy(self.p)
        p["tariff_scenarios"][0]["rate"] = .5
        with self.assertRaises(ValueError):
            simulate(p)


if __name__ == "__main__":
    unittest.main()
