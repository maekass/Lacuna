"use client";

import { Suspense } from "react";
import { InvestmentGradeReimbursementIntel } from "@/app/lazyDashboard";
import MotionSection from "@/components/ui/MotionSection";
import SectionHeader from "@/components/ui/SectionHeader";

const SECTION = "mb-16 scroll-mt-20 sm:scroll-mt-28";

/** Sector breakdown of the verified transaction file. Lives on Deals. */
export default function DealSectorSection() {
  return (
    <MotionSection id="sector-deals" delay={0.12} className={SECTION}>
      <SectionHeader
        title="Deals by sector"
        description="Verified acquisitions joined to the target company's sector. Counts and the newest rows come from the curated file. This is not a reimbursement estimate."
      />
      <Suspense fallback={null}>
        <InvestmentGradeReimbursementIntel />
      </Suspense>
    </MotionSection>
  );
}
