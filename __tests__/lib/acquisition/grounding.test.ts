import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AcquisitionSuccess } from "@/lib/acquisition/contracts";
import type { AssertionInput } from "@/lib/acquisition/extraction";
import { EVIDENCE_HOURS } from "@/lib/acquisition/gateway";
import {
  attachAssertions,
  groundAssertion,
  reconcile,
  sameClaim,
} from "@/lib/acquisition/governance";
import { createReviewService } from "@/lib/acquisition/review";
import { reviewClaims } from "@/lib/acquisition/swarms";
import { harness, request, TRIAL } from "../../helpers/acquisition";

const fixture = (name: string) =>
  readFileSync(
    path.resolve(__dirname, "../../../data/acquisition/fixtures", name),
    "utf8",
  );

const money = (value: string, unit: string, quote: string): AssertionInput => ({
  domain: "investment",
  subject: "Example Bio",
  field: "financial_position",
  metric: "operating_cash_flow",
  value,
  unit,
  quote,
});
const trial = (
  field: AssertionInput["field"],
  value: string,
  quote: string,
  unit: string | null = null,
): AssertionInput => ({
  domain: "clinical",
  subject: "NCT01620528",
  field,
  metric: "measure",
  value,
  unit,
  quote,
});
const status = (input: AssertionInput, body = input.quote) =>
  groundAssertion(input, body).status;

describe("assertion grounding", () => {
  it("keeps the sign of accounting figures", () => {
    for (
      const [text, value, unit] of [
        [
          "Example Bio net cash flow was ($56,800) in the quarter",
          "56800",
          "USD",
        ],
        ["Example Bio net cash flow was -$45 million in Q4", "45", "USD_M"],
        [
          "Example Bio operating cash flow was ($56.8) million",
          "56.8",
          "USD_M",
        ],
      ]
    ) {
      expect(status(money(value, unit, text)), text).toBe("quarantined");
      expect(status(money(`-${value}`, unit, text)), text).toBe("unverified");
    }
    expect(
      status(money(
        "90",
        "USD_M",
        "Example Bio reported revenue of EUR 81.0 million ($90 million)",
      )),
    ).toBe("unverified");
  });

  it("binds units to the figure they describe", () => {
    expect(
      status(
        money(
          "31714394",
          "USD",
          "Example Bio revenue rose after issuing 31,714,394 warrants at $2.555 per share",
        ),
      ),
    ).toBe("quarantined");
    expect(
      status(
        money(
          "81.0",
          "USD_M",
          "Example Bio revenue was EUR 81.0 million ($90 million)",
        ),
      ),
    ).toBe("quarantined");
    expect(
      status(trial(
        "efficacy_result",
        "24.2",
        "NCT01620528 response score was 24.2 at high dose",
        "os",
      )),
    ).toBe("quarantined");
    expect(
      status(trial(
        "efficacy_result",
        "24.2",
        "NCT01620528 median PFS was 24.2 weeks",
        "probability",
      )),
    ).toBe("quarantined");
  });

  it("refuses negated, forward-looking and misattributed claims", () => {
    const refused = [
      status(trial(
        "regulatory_milestone",
        "FDA approval",
        "NCT01620528 update: FDA approval was not granted",
      )),
      status(trial(
        "primary_endpoint",
        "overall survival",
        "NCT01620528 did not meet its primary endpoint of overall survival",
      )),
      status(
        trial("efficacy_result", "50", "achieve 50% response rate", "%"),
        "NCT01620528 did not achieve 50% response rate.",
      ),
      status(trial(
        "regulatory_milestone",
        "FDA approval",
        "The NCT01620528 sponsor expects FDA approval in 2027",
      )),
      status(
        trial(
          "enrollment",
          "872",
          "Trial NCT00000001 enrolled 872 participants",
          "participants",
        ),
        "NCT01620528 is recruiting. Trial NCT00000001 enrolled 872 participants.",
      ),
      status(
        {
          ...money("4.0", "USD_B", "$4.0 billion in annual revenue"),
        },
        "Buyer Co, which reported $4.0 billion in annual revenue, acquired Example Bio.",
      ),
      status({
        domain: "investment",
        subject: "Example Bio",
        field: "healthcare_ma",
        value: "acquire Example Bio",
        quote: "Buyer Co plans to acquire Example Bio pending board approval",
      }),
    ];
    expect(refused).toEqual(refused.map(() => "quarantined"));
  });

  it("separates upfront consideration from contingent milestones", () => {
    expect(status({
      domain: "investment",
      subject: "Example Bio",
      field: "deal_terms",
      metric: "upfront",
      value: "3.15",
      unit: "USD_B",
      quote:
        "Buyer Co completed the acquisition of Example Bio for $3.15 billion upfront and up to $1.85 billion in contingent milestones",
    })).toBe("unverified");
  });

  it("compares money across scales", () => {
    expect(sameClaim(
      { value: "16336000", unit: "USD" },
      { value: "16.336", unit: "USD_M" },
    )).toBe(true);
    expect(sameClaim(
      { value: "16", unit: "USD" },
      { value: "16", unit: "EUR" },
    )).toBe(false);
  });
});

describe("verification paths", () => {
  it("does not let weak classifications corroborate", async () => {
    const h = harness();
    const review = createReviewService(h.store, () => h.w.now);
    const official = await h.agent.acquire(
      request({ url: TRIAL }),
    ) as AcquisitionSuccess;
    const quote = "NCT01620528 enrolled 872 participants";
    h.w.content = () => `${quote} in the study.`;
    const page = await h.agent.acquire(
      request({ id: "p" }),
    ) as AcquisitionSuccess;
    const peer = attachAssertions(page.record, page.content, [
      { ...trial("enrollment", "872", quote, "participants"), metric: null },
    ]);
    expect(peer.assertions.at(-1)?.status).toBe("unverified");
    const statusOf = (r: typeof peer) =>
      reconcile([official.record, r], h.w.now)[0].assertions
        .find((a) => a.field === "enrollment")?.status;
    expect(statusOf(peer)).toBe("corroborated");
    expect(statusOf({ ...peer, evidenceClassification: "spontaneous_report" }))
      .toBe("unverified");
    expect(await review.facts()).toEqual([]);
  });

  it("corroborates structured safety results", async () => {
    const h = harness();
    const text = fixture("ctg-nct01620528-results.json");
    h.w.official = () => ({ status: 200, headers: {}, body: text });
    const official = await h.agent.acquire(
      request({ url: TRIAL }),
    ) as AcquisitionSuccess;
    const safety = official.record.assertions.find((a) =>
      a.field === "safety_finding"
    )!;
    const quote =
      `NCT01620528 reported serious adverse events in ${safety.value} participants`;
    h.w.content = () => `${quote}.`;
    const page = await h.agent.acquire(
      request({ id: "p" }),
    ) as AcquisitionSuccess;
    const peer = attachAssertions(page.record, page.content, [{
      domain: "clinical",
      subject: safety.subject,
      field: safety.field,
      metric: safety.metric,
      value: safety.value,
      unit: safety.unit,
      quote,
    }]);
    const [left] = reconcile([official.record, peer], h.w.now);
    expect(left.assertions.find((a) => a.id === safety.id)?.status).toBe(
      "corroborated",
    );
  });

  it("verifies SEC filings only as issuer filings on request", async () => {
    const h = harness();
    const text = fixture("xbrl-leonabio-cash.json");
    h.w.official = () => ({ status: 200, headers: {}, body: text });
    const url =
      "https://data.sec.gov/api/xbrl/companyconcept/CIK0001620463/us-gaap/CashAndCashEquivalentsAtCarryingValue.json";
    const r = await h.agent.acquire(request({ url })) as AcquisitionSuccess;
    const review = createReviewService(h.store, () => h.w.now);
    const assertionIds = [r.record.assertions[0].id];
    await expect(review.promote(r.record.id, {
      reviewer: "reviewer",
      assertionIds,
      allowOfficialPrimary: true,
    })).rejects.toThrow(/corroborated/);
    const done = await review.promote(r.record.id, {
      reviewer: "reviewer",
      assertionIds,
      allowIssuerFiling: true,
    });
    expect(done.evidenceClassification).toBe("company_reported");
    expect(done.assertions[0].support).toBe("issuer_filing");
    expect(await review.facts()).toHaveLength(1);

    h.w.now += (EVIDENCE_HOURS + 1) * 3_600_000;
    const again = await h.agent.acquire(request({ url })) as AcquisitionSuccess;
    expect(again.record.id).not.toBe(r.record.id);
    expect(again.record.verificationStatus).toBe("verified");
    expect(again.record.reviewedBy).toBe("reviewer");
  });

  it("keeps claim review inside one metric", async () => {
    const h = harness();
    const quote = "NCT01620528 PFS was 12 months and ORR was 42%";
    h.w.content = () => `${quote}.`;
    const page = await h.agent.acquire(request()) as AcquisitionSuccess;
    const record = attachAssertions(page.record, page.content, [
      { ...trial("efficacy_result", "12", quote, "months"), metric: "pfs" },
      { ...trial("efficacy_result", "42", quote, "%"), metric: "orr" },
      {
        ...trial(
          "efficacy_result",
          "12",
          "NCT01620528 PFS was 12 months",
          "months",
        ),
        metric: "orr",
      },
    ]);
    const [result] = reviewClaims(
      [{
        subject: "NCT01620528",
        field: "efficacy_result",
        value: "12",
        unit: "months",
        origin: "clinical",
      }],
      [record],
      h.w.now,
    );
    expect(result).toMatchObject({ verdict: "unsupported", evidence: [] });
  });
});
