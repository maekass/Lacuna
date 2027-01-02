"""Read-only structural certification and bounded public-source probes.

Reachability or a body digest never constitutes clinical, regulatory or deal
verification. This job cannot promote data or claim external certification.
"""
import argparse
import csv
import hashlib
import math
from http.client import HTTPException
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "data/cited-year-end-2026"
DATA = ROOT / "src/data/dataset.verified.json"
ALLOWED_HOSTS = {
    "www.hologic.com", "hologic.com", "www.sec.gov", "sec.gov",
    "www.moneymakers.com", "moneymakers.com", "pmc.ncbi.nlm.nih.gov",
    "pubmed.ncbi.nlm.nih.gov", "investors.gilead.com", "www.gilead.com",
    "www.reveal-genomics.com", "reveal-genomics.com", "eqtgroup.com", "www.eqtgroup.com", "clinicaltrials.gov",
    "www.clinicaltrials.gov", "www.prnewswire.com", "prnewswire.com",
    "www.fda.gov", "fda.gov", "www.whitehouse.gov", "whitehouse.gov",
    "content.govdelivery.com", "reports.weforum.org",
    "www.thedefinitivetrial.eu", "thedefinitivetrial.eu", "www.providencehealthplan.com",
}
SCOPES = {"precision_core", "ownership_context", "regulatory_context", "market_context"}
SAFE_ID = re.compile(r"^[a-z0-9][a-z0-9-]*$")
PENDING = "pending_human_review"
MAX_BYTES = 4 * 1024 * 1024


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def validate_date(value, cutoff):
    if value is None:
        return
    require(isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value), "bad date")
    require(date.fromisoformat(value) <= cutoff, "future-dated evidence")


def allowed_url(url):
    u = urllib.parse.urlsplit(url)
    return (
        u.scheme == "https" and u.hostname in ALLOWED_HOSTS
        and u.username is None and u.password is None and u.port in (None, 443)
    )


def normalized(s):
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def crossref(ledger, dataset):
    entries = [
        (table, x["id"], x.get("name", x.get("targetName", "")), x.get("acquirerName", ""))
        for table in ("companies", "acquirers", "acquisitions") for x in dataset[table]
    ]
    ids = {i for _, i, _, _ in entries}
    result = []
    for row in ledger["records"] + ledger["exclusions"]:
        require(set(row["catalog_refs"]) <= ids, f"unknown canonical id: {row['id']}")
        # Exact normalized matches only; similar names are not entity resolution.
        names = {normalized(n) for n in row["entities"]}
        matches = [
            {"table": t, "id": i, "name": n, "acquirerName": a}
            for t, i, n, a in entries if normalized(n) in names or normalized(a) in names
        ]
        result.append({"id": row["id"], "explicit_prior_refs": row["catalog_refs"],
                       "exact_name_matches": matches, "requires_entity_review": True})
    return result


def validate(ledger, dataset, candidate_rows):
    require(ledger["schema_version"] == 1 and ledger["provenance"] == "cited_precision_2026", "schema")
    cutoff = date.fromisoformat(ledger["as_of"])
    all_rows = ledger["records"] + ledger["exclusions"]
    keys = [r["id"] for r in all_rows]
    require(len(keys) == len(set(keys)) and all(SAFE_ID.fullmatch(x) for x in keys), "duplicate or bad IDs")
    expected_candidates = {}
    for r in ledger["records"]:
        scope = r["scope"]
        require(scope in SCOPES, f"invalid scope: {r['id']}")
        require(r.get("verified_as_of") is not None, f"missing verified_as_of: {r['id']}")
        validate_date(r["verified_as_of"], cutoff)
        require(r["review_status"] == PENDING and r["included_in_verified_counts"] is False, "review boundary")
        require(r["sources"] and r["limitations"], "missing provenance or caveat")
        require(r["entities"] and r["statement"], "missing subject or assertion")
        validate_date(r["event_date"], cutoff)
        validate_date(r["closed_date"], cutoff)
        if r["closed_date"]:
            require(r["kind"] == "acquisition" and r["event_date"] <= r["closed_date"], "closing chronology")
        if "financing" in r:
            fin = r["financing"]
            require(r["kind"] == "financing" and r["closed_date"] is None, "financing boundary")
            validate_date(fin["agreement_date"], cutoff)
            validate_date(fin["confirmed_close_date"], cutoff)
            require(fin["status"] in {"announced_pending_close", "closed"}, "financing status")
            require((fin["confirmed_close_date"] is not None) == (fin["status"] == "closed"),
                    "financing close status mismatch")
            require(fin["agreement_date"] <= r["event_date"], "financing chronology")
            if fin["confirmed_close_date"]:
                require(fin["agreement_date"] <= fin["confirmed_close_date"], "financing chronology")
            if fin["expected_close_date"]:
                require(date.fromisoformat(fin["expected_close_date"]) >= date.fromisoformat(fin["agreement_date"]),
                        "expected financing close chronology")
        for s in r["sources"]:
            require(allowed_url(s["url"]) and s["locator"], "invalid source")
            validate_date(s["public_date"], cutoff)
        for m in r["metrics"]:
            require(isinstance(m["value"], (int,float)) and not isinstance(m["value"],bool)
                    and math.isfinite(m["value"]) and m["value"] >= 0 and m["unit"] and m["basis"], "invalid numeric observation")
        if scope == "precision_core":
            c = r["clinical"]
            require(c and c["asset"] and c["evidence_locator"], "precision record needs asset evidence")
            if "phase3_registry_observation" in c:
                observation = c["phase3_registry_observation"]
                require(isinstance(observation, dict), "invalid phase 3 registry observation")
                require(observation.get("accessed_date") is not None, "registry observation needs accessed_date")
                validate_date(observation["accessed_date"], cutoff)
                require(not {"registry_status", "enrollment_count", "has_results"} & observation.keys(),
                        "registry observation duplicates parent fields")
            if c["modality"] == "therapeutic":
                require(c["trial_phase"] and set(c["trial_phase"]) <= {"PHASE1","PHASE2","PHASE3","PHASE4"}, "clinical phase")
                require(re.fullmatch(r"NCT\d{8}",c["trial_id"]), "trial identifier")
                require(any(s["kind"] == "trial_registry" and s["url"].endswith(c["trial_id"])
                            for s in r["sources"]), "trial evidence missing")
                validate_date(c["trial_last_updated"], cutoff)
            elif c["modality"] == "diagnostic":
                require(c["trial_phase"] is None and any(s["kind"] == "peer_reviewed" for s in r["sources"]), "diagnostic evidence")
                u = c.get("clinical_utility_trial")
                if u:
                    require(re.fullmatch(r"NCT\d{8}", u["trial_id"]) and
                            any(s["kind"] == "trial_registry" and s["url"].endswith(u["trial_id"])
                                for s in r["sources"]), "clinical utility trial evidence missing")
                    require(u["trial_phase"] == ["NA"] and isinstance(u["has_results"], bool),
                            "diagnostic clinical utility registry phase/results")
                    validate_date(u["trial_last_updated"], cutoff)
                if c.get("coverage_lead"):
                    validate_date(c["coverage_lead"]["effective_date"], cutoff)
                    require(any(s["kind"] == "payer_policy" for s in r["sources"]), "payer policy source missing")
            else:
                raise ValueError("non-precision clinical modality")
            if r["kind"] == "acquisition":
                key = (r["entities"][1], r["entities"][0], r["event_date"])
                require(key not in expected_candidates, "duplicate evidence acquisition")
                upfront = [m for m in r["metrics"] if m["name"] == "upfront_cash"]
                require(len(upfront) <= 1, "ambiguous upfront consideration")
                if upfront:
                    require(upfront[0]["unit"] == "USD_M" and
                            upfront[0]["basis"] == "cash_free_debt_free_upfront",
                            "unsupported upfront consideration basis")
                expected_candidates[key] = (r["closed_date"], upfront[0]["value"] if upfront else None)
        else:
            require(r["clinical"] is None, "context cannot masquerade as core asset")
    for r in ledger["exclusions"]:
        require(r["screen_status"] == "excluded_from_precision_2026_update" and r["reason"]
                and r["classification_source_url"].startswith("https://"), "exclusion record")
    found = set()
    for r in candidate_rows:
        require(r["status"] == "pending" and not r["reviewed_by"] and not r["reviewed_at"], "not reviewer approved")
        require(r["deal_type"] == "Acquisition", "only precision M&A candidates in CSV")
        key = (r["target_name"], r["acquirer_name"], r["announced_date"])
        require(key not in found, "duplicate candidate")
        found.add(key)
        require(key in expected_candidates, "unexpected candidate")
        expected_close, expected_price = expected_candidates[key]
        require((r["closed_date"] or None) == expected_close, "candidate close date mismatch")
        raw_price = r["deal_value_millions"]
        if expected_price is None:
            require(raw_price == "", "undisclosed consideration must be blank")
        else:
            require(raw_price != "", "missing upfront consideration")
            actual_price = float(raw_price)
            require(math.isfinite(actual_price) and actual_price == expected_price,
                    "candidate upfront consideration mismatch")
        require(allowed_url(r["primary_source_url"]) and allowed_url(r["secondary_source_url"]), "invalid candidate URL")
        require(r["deal_value_note"], "missing consideration qualification")
    require(found == set(expected_candidates), "candidate and evidence ledgers disagree")
    return crossref(ledger, dataset)


class ControlledRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not allowed_url(newurl):
            raise ValueError("redirect outside source allowlist")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def probe(url):
    # Fixed public allowlist; no credentials, no cookies, no mutation.
    try:
        require(allowed_url(url), "unapproved URL")
        req = urllib.request.Request(url, headers={"User-Agent":"Lacuna public evidence check/1.0",
            "Accept":"application/json,text/html,application/pdf,*/*"})
        opener = urllib.request.build_opener(ControlledRedirect())
        with opener.open(req, timeout=15) as response:
            if response.status != 200:
                return {"url":url,"status":"review_required_http","http":response.status}
            body = response.read(MAX_BYTES + 1)
            if len(body) > MAX_BYTES:
                return {"url":url,"status":"review_required_size_limit","http":response.status}
            result = {"url":url, "status":"reachable_unreviewed", "http":response.status,
                      "bytes":len(body), "sha256":digest(body)}
            if "/api/v2/studies/" in url:
                d = json.loads(body)
                p = d["protocolSection"]
                result["trial"] = {"id":p["identificationModule"]["nctId"],
                    "status":p["statusModule"]["overallStatus"],
                    "phases":p["designModule"].get("phases",[]),
                    "last_updated":p["statusModule"]["lastUpdatePostDateStruct"]["date"],
                    "has_results":d.get("hasResults")}
            return result
    except (HTTPException, OSError, ValueError, KeyError, TypeError) as exc:
        return {"url":url, "status":"review_required_fetch", "error_type":type(exc).__name__,
                "http":getattr(exc,"code",None)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out",type=Path,required=True)
    ap.add_argument("--probe",action="store_true")
    args = ap.parse_args()
    raw = (DIR/"evidence.json").read_bytes()
    canonical_raw = DATA.read_bytes()
    csv_path = DIR/"precision_deal_candidates.csv"
    ledger, canonical = json.loads(raw), json.loads(canonical_raw)
    with csv_path.open(newline="") as f:
        candidates = list(csv.DictReader(f))
    matches = validate(ledger, canonical, candidates)
    now = datetime.now(timezone.utc)
    report = {
        "schema_version":1,"checked_at":now.isoformat(),
        "scope":"internal_structural_attestation_not_external_certification",
        "structural_validation":"PASS",
        "evidence_status":"human_review_required",
        "public_dataset_mutated":False,
        "verified_dataset_sha256":digest(canonical_raw),
        "evidence_sha256":digest(raw),"candidate_csv_sha256":digest(csv_path.read_bytes()),
        "verification_as_of":min(r["verified_as_of"] for r in ledger["records"]),
        "register_as_of":ledger["as_of"],
        "record_verification_as_of":{r["id"]:r["verified_as_of"] for r in ledger["records"]},
        "canonical_counts":{k:len(canonical[k]) for k in ("companies","acquirers","acquisitions")},
        "cross_reference":matches,
        "sources":[], "trial_changes":[], "source_fingerprint_changes":[],
    }
    if args.probe:
        urls = sorted({s["url"] for r in ledger["records"] for s in r["sources"]})
        # Bounded set of known URLs; fail validation if scope grows unexpectedly.
        require(len(urls) <= 32, "source cap exceeded")
        with ThreadPoolExecutor(max_workers=3) as ex:
            report["sources"] = list(ex.map(probe, urls))
        live = {s["trial"]["id"]:s["trial"] for s in report["sources"] if "trial" in s}
        for r in ledger["records"]:
            c = r.get("clinical") or {}
            c = c.get("clinical_utility_trial", c)
            if "trial_id" not in c:
                continue
            t = live.get(c["trial_id"])
            if not t or (t["status"], sorted(t["phases"]), t["last_updated"]) != (
                c["trial_status"], sorted(c["trial_phase"]), c["trial_last_updated"]
            ) or t["has_results"] != c.get("has_results", False):
                report["trial_changes"].append({"id":r["id"],"live":t,"action":"review_required"})
        baseline_path = DIR / "internal-evidence-attestation-2026-12-27.json"
        if baseline_path.exists():
            baseline_sources = json.loads(baseline_path.read_text())["sources"]
            prior = {x["url"]: x.get("sha256") for x in baseline_sources}
            report["source_fingerprint_changes"] = [
                {"url": x["url"], "baseline_sha256": prior[x["url"]],
                 "current_sha256": x["sha256"], "action": "semantic_review_required"}
                for x in report["sources"] if x.get("sha256") and prior.get(x["url"])
                and x["sha256"] != prior[x["url"]]
            ]
        report["source_check"] = "REVIEW_REQUIRED" if report["trial_changes"] or report["source_fingerprint_changes"] or any(
            x["status"] != "reachable_unreviewed" for x in report["sources"]) else "REACHABLE_NOT_REVERIFIED"
    else:
        report["source_check"] = "NOT_RUN"
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    print("Structural validation PASS; source status:",report["source_check"],
          "; all records remain pending human review.")


if __name__ == "__main__":
    main()
