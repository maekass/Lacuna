---
cron: "30 12 * * *"
---

Run the daily women's health life-science M&A check.

Call verify_life_science_dataset, then scan_recent_ma with no arguments.

Write the digest from the tool results: dataset counts and missing sources,
staged SEC filings with source URLs, rejected consumer or wellness hits, and
cited websites that were not fetched.

Do not edit the verified dataset. Do not fetch any site other than what the scan
tool already queried. Do not invent filings or deal values.
