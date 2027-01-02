import copy
import csv
import json
import unittest
from http.client import IncompleteRead
from unittest.mock import MagicMock, patch

from cited_year_end_evidence import DIR, DATA, validate, allowed_url, probe
from cited_year_end_tariff import INPUT, simulate, outcome


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.ledger = json.loads((DIR/"evidence.json").read_text())
        self.dataset = json.loads(DATA.read_text())
        with (DIR/"precision_deal_candidates.csv").open(newline="") as f:
            self.csv = list(csv.DictReader(f))

    def test_checked_in_evidence_valid(self):
        self.assertEqual(len(validate(self.ledger,self.dataset,self.csv)),17)

    def test_approval_is_never_inferred(self):
        self.ledger["records"][0]["review_status"] = "approved"
        with self.assertRaises(ValueError):
            validate(self.ledger,self.dataset,self.csv)

    def test_future_date_rejected(self):
        self.ledger["records"][1]["closed_date"] = "2030-01-01"
        with self.assertRaises(ValueError):
            validate(self.ledger,self.dataset,self.csv)

    def test_missing_verified_as_of_rejected(self):
        del self.ledger["records"][0]["verified_as_of"]
        with self.assertRaisesRegex(ValueError, "missing verified_as_of"):
            validate(self.ledger,self.dataset,self.csv)

    def test_verified_as_of_after_register_cutoff_rejected(self):
        self.ledger["records"][0]["verified_as_of"] = "2027-01-02"
        with self.assertRaisesRegex(ValueError, "future-dated evidence"):
            validate(self.ledger,self.dataset,self.csv)

    def test_registry_observation_rejects_duplicated_fields(self):
        record = next(
            r for r in self.ledger["records"] if r["id"] == "leonabio-private-placement-2026"
        )
        record["clinical"]["phase3_registry_observation"]["registry_status"] = "RECRUITING"
        with self.assertRaisesRegex(ValueError, "registry observation duplicates parent fields"):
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


    def test_stale_close_date_rejected(self):
        self.ledger["records"][1]["closed_date"] = "2026-12-22"
        with self.assertRaisesRegex(ValueError, "close date mismatch"):
            validate(self.ledger,self.dataset,self.csv)

    def test_wrong_upfront_price_rejected(self):
        for value in ("", "5000", "1850", "nan", "inf"):
            with self.subTest(value=value):
                self.csv[1]["deal_value_millions"] = value
                with self.assertRaises(ValueError):
                    validate(self.ledger,self.dataset,self.csv)

    def test_undisclosed_price_cannot_be_zero(self):
        self.csv[0]["deal_value_millions"] = "0"
        with self.assertRaisesRegex(ValueError, "undisclosed consideration"):
            validate(self.ledger,self.dataset,self.csv)

    def test_diagnostic_utility_trial_needs_registry(self):
        self.ledger["records"][1]["clinical"]["clinical_utility_trial"]["trial_id"] = "NCT00000000"
        with self.assertRaisesRegex(ValueError, "clinical utility trial evidence missing"):
            validate(self.ledger,self.dataset,self.csv)

    def test_changed_ledger_upfront_price_rejected(self):
        self.ledger["records"][2]["metrics"][0]["value"] = 3100
        with self.assertRaisesRegex(ValueError, "upfront consideration mismatch"):
            validate(self.ledger,self.dataset,self.csv)

    def test_financing_not_exported_as_acquisition(self):
        r = next(r for r in self.ledger["records"] if r["id"] == "leonabio-private-placement-2026")
        self.assertEqual(r["kind"], "financing")
        self.assertEqual(r["clinical"]["trial_phase"], ["PHASE3"])
        self.assertIsNone(r["financing"]["confirmed_close_date"])
        self.assertNotIn("LeonaBio", [row["target_name"] for row in self.csv])
        bad = dict(self.csv[0], target_name="LeonaBio", acquirer_name="Investor syndicate", announced_date="2026-12-23")
        with self.assertRaisesRegex(ValueError, "unexpected candidate"):
            validate(self.ledger,self.dataset,self.csv+[bad])

    def test_pending_financing_cannot_assert_close(self):
        r = next(r for r in self.ledger["records"] if r["id"] == "leonabio-private-placement-2026")
        r["financing"]["confirmed_close_date"] = "2026-12-28"
        with self.assertRaisesRegex(ValueError, "financing close status mismatch"):
            validate(self.ledger,self.dataset,self.csv)

    def test_incomplete_response_isolated(self):
        response = MagicMock(status=200)
        response.__enter__.return_value = response
        response.read.side_effect = IncompleteRead(b"truncated")
        opener = MagicMock()
        opener.open.return_value = response
        with patch("cited_year_end_evidence.urllib.request.build_opener", return_value=opener):
            result = probe("https://www.hologic.com/about")
        self.assertEqual(result["status"], "review_required_fetch")
        self.assertEqual(result["error_type"], "IncompleteRead")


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
