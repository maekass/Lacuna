# Acquisition review records

Each review was performed by a separately started AI reviewer agent working on a
detached checkout of the named commit. The implementing agent wrote the briefs.
Reviewers are summarized here with the grades they gave; none of the grades were
assigned by the author.

## Dimension reviews at `e05b4b1e`

Commit `e05b4b1e7ec80bdeee42eaafa6fa926d0b0db5c9`. Ten reviewers, one dimension
each.

| Dimension                   | Grade | Main findings                                                                    |
| --------------------------- | ----- | -------------------------------------------------------------------------------- |
| Architecture                | C     | Split evidence lifecycle, no revision control, unbounded history reads           |
| Functional correctness      | B     | Failing cycles reported success, queue halting and deduplication errors          |
| Security                    | B     | Overridable supervision, broad credentials, weak injection and redirect handling |
| Clinical validity           | C     | Same-source corroboration, estimated enrollment as fact, FAERS misclassified     |
| Financial validity          | C     | Loose grounding, SEC self-corroboration, unit-blind claim review                 |
| Data integrity              | C     | Missed same-source conflicts, unverified value and unit binding                  |
| Budget enforcement          | B     | Blocked kill switch, droppable automatic kill, permissive supervision            |
| Orchestration               | C     | Head rules could override the base verdict, advisory and claim review errors     |
| Testing and reproducibility | C     | Untested live spending controls and Postgres ledger, non-comparable benchmarks   |
| Mission alignment           | C     | Missing diligence fields, keyword matches stored as facts                        |

Commit `e7e5166a` addressed these findings.

## First acceptance round at `5d7c9688`

Commit `5d7c968836fe3679326bec00095284e031ad60fa`. These reviewers also read the
earlier dimension reviews.

| Reviewer  | Decision               | Grades                                               |
| --------- | ---------------------- | ---------------------------------------------------- |
| Platform  | Accept with conditions | Architecture A, functional A, budget A, security B   |
| Assurance | Accept with conditions | Orchestration B, testing B, budget B, security B     |
| Evidence  | Reject                 | Clinical C, financial D, data integrity B, mission B |

Commit `859159cf` tightened grounding, corroboration and evidence storage in
response.

## Second acceptance round at `2b63ee8b`

Commit `2b63ee8b35ad7dec8270a79e25ab58412bd002a7`. A new set of three reviewers
worked without access to earlier reviews.

| Reviewer  | Decision               | Grades                                               |
| --------- | ---------------------- | ---------------------------------------------------- |
| Platform  | Reject                 | Architecture B, functional B, security B, budget B   |
| Assurance | Accept with conditions | Budget A, orchestration B, testing C, security C     |
| Evidence  | Accept with conditions | Clinical C, financial D, data integrity C, mission C |

All three ran the 141 acquisition tests on Postgres and saw them pass.

### Platform

Runtime controls held in its probes. It rejected because a pull request can skip
supervision, the substring rules miss edits to control logic, and the live key
must be an Admin key. Medium findings were a DNS rebinding window, late
validation of Bright Data redirects, official JSON above the text cap, missed
injection phrasing, 100 credits of tolerated usage drift, in-process
capabilities and the shared database credential.

### Assurance

Budget enforcement was graded A after the entitlement, locking and retry checks
held. The conditions were two failing CI checks on that commit, a supervision
gap for an extra job in the daily workflow, head rules running with network
access before install, queue deduplication that let a refused request block a
valid one, and the unexecuted Bright Data benchmark configurations.

### Evidence

Structured extraction from ClinicalTrials.gov, openFDA and SEC XBRL matched the
fixtures. Of 41 probe attacks on supplied assertions, 29 passed grounding, and
several were released as verified. Other findings covered undetected conflicts,
edited evidence the audit missed, expired evidence shown as verified, false unit
conflicts, a weak reviewer identity check and keyword-based mission screening.

## Response at `bacb1d5e`

Commit `bacb1d5e946b7bad8d49572951023c1874bc43dd` changed the following. It has
not been independently re-reviewed, so no grade is claimed for it.

- Only structured assertions from official APIs can be corroborated or verified.
  Supplied and narrative assertions can still raise conflicts.
- Each evidence revision has a digest in the ledger, checked by the audit and
  when facts are released.
- `record` shows expired evidence as expired.
- Supervision runs only the base commit's rules, confines the environment to the
  two acquisition jobs and pins the budget policy's digest.
- Advice respects role priorities, and the queue falls through to the next
  requester after a request-specific refusal.
- Grounding, conflict detection, unit matching and mission terms were extended.
- The failing ESLint and compliance checks were fixed.
