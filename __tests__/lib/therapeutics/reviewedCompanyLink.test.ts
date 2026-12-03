import { describe, expect, it } from "vitest";
import { endometriosisTherapeuticsGraph } from "@/data/therapeutics/endometriosis";
import {
  verifiedCompanyIdForOrganization,
} from "@/lib/therapeutics/reviewedCompanyLink";

describe("reviewed organization identity", () => {
  it("does not link endometriosis organizations to verified companies", () => {
    expect(endometriosisTherapeuticsGraph.organizations.length).toBeGreaterThan(
      0,
    );
    for (const org of endometriosisTherapeuticsGraph.organizations) {
      expect(verifiedCompanyIdForOrganization(org.id)).toBeNull();
    }
  });

  it("ignores a link that has no reviewer reason", () => {
    expect(verifiedCompanyIdForOrganization("org-myovant", [{
      organizationId: "org-myovant",
      companyId: "company-reviewed",
      reason: "   ",
    }])).toBeNull();
    expect(verifiedCompanyIdForOrganization("org-myovant", [{
      organizationId: "org-myovant",
      companyId: "company-reviewed",
      reason: "Reviewed: same registrant as the verified company row.",
    }])).toBe("company-reviewed");
  });
});
