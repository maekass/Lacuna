"use client";

import Link from "next/link";
import {
  BurdenCapitalGap,
  BurdenCapitalGapValuation,
  ClinicalTrialTracker,
  CommercializationReadiness,
  DomesticStudyCatalog,
  EvidenceMaturityDashboard,
  HealthEquityDashboard,
  ImpactOpportunityCard,
  VariantCallsetBrowser,
} from "@/app/lazyDashboard";
import PatientEmpowermentPanel from "@/components/PatientEmpowermentPanel";
import WomensHealthExitsContext from "@/components/WomensHealthExitsContext";
import RhCapitalPortfolioContext from "@/components/RhCapitalPortfolioContext";
import SpaceWhResearchGapsPanel from "@/components/SpaceWhResearchGapsPanel";
import MotionSection from "@/components/ui/MotionSection";
import SectionHeader from "@/components/ui/SectionHeader";
import BiotheranosticsDossierLink from "@/components/BiotheranosticsDossierLink";
import RnpvSandboxLink from "@/components/RnpvSandboxLink";
import AssayReadinessSummary from "@/components/research/AssayReadinessSummary";
import MarketContextLookup from "@/components/research/MarketContextLookup";
import CatalyticVehiclesPanel from "@/components/research/CatalyticVehiclesPanel";
import HeartDiligencePanel from "@/components/research/HeartDiligencePanel";
import PediatricBridgePanel from "@/components/research/PediatricBridgePanel";
import GallupPivotalSurveyPanel from "@/components/research/GallupPivotalSurveyPanel";
import SbirSttrNoticePanel from "@/components/research/SbirSttrNoticePanel";
import { investorPortfolio } from "@/lib/data/portfolios";
import type { PatientEmpowermentInsightData } from "@/lib/research/patientEmpowermentInsightTypes";
import type { PatientEmpowermentSnapshot } from "@/lib/research/patientEmpowermentPipeline";
import type { TrialToTransactionSnapshot } from "@/lib/research/trialToTransactionPipeline";

const foregroundInvestor = investorPortfolio("foreground");

const SECTION = "mb-16 scroll-mt-20 sm:scroll-mt-28";

interface ResearchPageProps {
  empowermentSnapshot: PatientEmpowermentSnapshot;
  empowermentInsight?: PatientEmpowermentInsightData;
  spaceWhSnapshot: TrialToTransactionSnapshot;
}

export default function ResearchPage({
  empowermentSnapshot,
  empowermentInsight,
  spaceWhSnapshot,
}: ResearchPageProps) {
  return (
    <div>
      <header className="mb-10">
        <h1 className="lacuna-gradient-text text-3xl font-bold">
          Research workspace
        </h1>
        <p className="mt-2 max-w-2xl text-lacuna-blue">
          Clinical trials, registry fields, genomics, health equity, and patient
          empowerment baselines — public data labeled{" "}
          <code className="text-xs">cited_*</code>{" "}
          or affinity. Heuristic crosswalks stay here; they do not feed deal
          economics, comps, or dual-source badges.
        </p>
      </header>

      <MotionSection id="rnpv-sandbox" className={SECTION}>
        <RnpvSandboxLink />
      </MotionSection>

      <BiotheranosticsDossierLink />
      <ul className="mb-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
        <li className="bg-background px-4 py-3 text-sm text-lacuna-blue">
          <Link
            className="font-semibold text-lacuna-plum underline"
            href="/research/oncology/claim-integrity"
          >
            Oncology Claim-Integrity Monitor
          </Link>{" "}
          compares dated public claims with cited evidence. It is separate from
          valuation and exit-similarity panels.
        </li>
        <li className="bg-background px-4 py-3 text-sm text-lacuna-blue">
          <Link
            className="font-semibold text-lacuna-plum underline"
            href="/research/health-economics"
          >
            Health-economic evidence readiness
          </Link>{" "}
          lists missing inputs for burden, budget impact, and cost-effectiveness
          and does not compute a ratio.
        </li>
        <li className="bg-background px-4 py-3 text-sm text-lacuna-blue">
          <Link
            className="font-semibold text-lacuna-plum underline"
            href="/research/evidence"
          >
            Evidence ask
          </Link>{" "}
          retrieves dated public CMS excerpts and abstains when they do not
          support the question.
        </li>
        <li className="bg-background px-4 py-3 text-sm text-lacuna-blue">
          <Link
            className="font-semibold text-lacuna-plum underline"
            href="#sbir-sttr"
          >
            NIH SBIR/STTR notices
          </Link>{" "}
          are the open non-dilutive parent calendar. They are not awards, equity
          rounds, or deal values.
        </li>
        <li className="bg-background px-4 py-3 text-sm text-lacuna-blue">
          <Link
            className="font-semibold text-lacuna-plum underline"
            href="#gallup-pivotal"
          >
            Gallup–Pivotal survey
          </Link>{" "}
          records self-reported answers from the July 2026 full report. Those
          answers are not clinical prevalence and are not deal inputs.
        </li>
        <li className="bg-background px-4 py-3 text-sm text-lacuna-blue">
          <Link
            className="font-semibold text-lacuna-plum underline"
            href="#heart-diligence"
          >
            Catalytic and health-equity diligence
          </Link>{" "}
          places two public maternal-health cases on a descriptive HEART
          continuum. The same section lists cited catalytic vehicles. Those
          amounts are not deal values, a forecast, or investment advice.
        </li>
      </ul>

      <MotionSection id="burden-capital-gap" className={SECTION}>
        <SectionHeader
          title="Burden–Capital Opportunity Context"
          description="WEF/BCG Figure 3: sourced population burden and historical funding context across women's-health therapeutic areas. A research heuristic for diligence questions — not enterprise value. Widest contrast is outside the traditional bucket (CVD, metabolic). Burden columns pending IHME GBD 2023."
        />
        <div className="mb-8">
          <BurdenCapitalGap />
        </div>
        <SectionHeader
          title="Stage funding median"
          description="Burden–Capital Opportunity Context continued: US GBD 2021 burden and historical VC context — WEF-aligned for CVD/metabolic. Dollar output is the verified-dataset stage funding median only; editorial Rock Health / PitchBook medians and gap multipliers are not used as a price."
        />
        <BurdenCapitalGapValuation />
      </MotionSection>

      <MotionSection id="sbir-sttr" delay={0.02} className={SECTION}>
        <SectionHeader
          title="NIH SBIR and STTR notices"
          description="Open parent announcements from NIH SEED as of December 8, 2026. Normal total-cost limits for small businesses in areas Lacuna already covers. Approved waiver topics may exceed the SBA guideline. A notice is not an award, a Form D offering, or a valuation input."
        />
        <SbirSttrNoticePanel />
      </MotionSection>

      <MotionSection id="gallup-pivotal" className={SECTION}>
        <SectionHeader
          title="Gallup–Pivotal Women’s Health Survey"
          description="Cited survey answers from the full Gallup–Pivotal report, fielded July 14–22, 2026. Each figure keeps its question population, comparison group, printed page, and field dates. These are self-reported answers, not clinical prevalence, and they do not enter deal economics."
        />
        <GallupPivotalSurveyPanel />
      </MotionSection>

      <MotionSection id="womens-health-exits" delay={0.03} className={SECTION}>
        <SectionHeader
          title="Women's health exit landscape"
          description="AOA Dx Follow the Exits (Jan 2026): 276 exits and $100B+ in M&A/IPO value (2000–2025), often mis-tagged in PitchBook. Compared honestly to Lacuna's curated deal set."
        />
        <WomensHealthExitsContext />
      </MotionSection>

      <MotionSection id="rh-capital-portfolio" delay={0.04} className={SECTION}>
        <SectionHeader
          title={`${foregroundInvestor.investorName} portfolio`}
          description={`Cited funding and exit notes for the companies listed on rhcapital.vc. Shown on the network graph as ${foregroundInvestor.shortName}.`}
        />
        <RhCapitalPortfolioContext />
      </MotionSection>

      <MotionSection id="space-wh-gaps" delay={0.045} className={SECTION}>
        <SectionHeader
          title="Space research → trial → transaction"
          description="Space-linked women's health assets scored on a fixed pipeline (research signal → space validation → Earth trial → company → verified M&A). Gap matrix and LLM analyst expose where research never becomes a deal."
        />
        <SpaceWhResearchGapsPanel snapshot={spaceWhSnapshot} />
      </MotionSection>

      <MotionSection id="clinical-trials" delay={0.05} className={SECTION}>
        <SectionHeader
          title="Clinical Trials Worth Watching"
          description="Live oncology, pelvic health, fibroids, fertility, contraception, maternal health, sickle cell, GRAIL MCED, NCI HER2/pertuzumab, and platinum-resistant ovarian searches plus a cited domestic sample-size catalog."
        />
        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ClinicalTrialTracker />
          <DomesticStudyCatalog />
        </div>
        <p className="text-center text-xs text-lacuna-blue/80 mb-6" role="note">
          Trial search is live; cohort sample sizes are static citations.
          Model-derived trial scores are not displayed because Lacuna does not
          currently ship a version trained on a documented, versioned
          ClinicalTrials.gov cohort.
        </p>
      </MotionSection>

      <MotionSection id="evidence-maturity" delay={0.05} className={SECTION}>
        <SectionHeader
          title="Registry fields"
          description="ClinicalTrials.gov and openFDA fields on verified targets when a lookup returns them. Missing records stay blank. They are not a clinical-validation score. A separate curated note lists targets with a documented assay-readiness record."
        />
        <AssayReadinessSummary />
        <EvidenceMaturityDashboard />
      </MotionSection>

      <MotionSection id="market-context" delay={0.08} className={SECTION}>
        <SectionHeader
          title="After the product reaches the market"
          description="Clinic outcomes, manufacturer payments, Medicaid drug rows, listed patent dates, and device-event reports. A name lookup only. Missing matches stay blank. None of these fields enter a verified deal."
        />
        <MarketContextLookup />
      </MotionSection>

      <MotionSection id="variant-callsets" delay={0.1} className={SECTION}>
        <VariantCallsetBrowser />
      </MotionSection>

      <MotionSection id="patient-empowerment" delay={0.12} className={SECTION}>
        <SectionHeader
          title="Patient empowerment baseline"
          description="HLTH Foundation / Outcomes4Me (2022): cited empowerment gaps indexed 0–100 and crosswalked to Lacuna portfolio by sector + keyword affinity. GET /api/research/patient-empowerment."
        />
        <PatientEmpowermentPanel snapshot={empowermentSnapshot} />
      </MotionSection>

      <MotionSection id="health-equity" delay={0.15} className={SECTION}>
        <SectionHeader
          title="Genetic Markers & Health Equity"
          description="Maternal mortality, PCOS, hereditary breast cancer, sickle cell, lupus, and Lynch syndrome — with disparities that disproportionately affect Black women in the verified portfolio."
        />
        <HealthEquityDashboard empowermentInsight={empowermentInsight} />
      </MotionSection>

      <MotionSection id="pediatric-keyword-match" className={SECTION}>
        <SectionHeader
          title="Pediatric keyword matches"
          description="Verified companies whose name or description matches a pediatric keyword. Each result is a keyword match. The company keeps its stored sector."
        />
        <PediatricBridgePanel />
      </MotionSection>

      <MotionSection id="heart-diligence" className={SECTION}>
        <SectionHeader
          title="Catalytic & health equity diligence"
          description="HEART-aligned descriptive placements for Mae and Millie, then Lifecycle Capital's published instruments. A cited catalog of catalytic vehicles follows in this section. Not a Rhia Ventures score, not a forecast, and not investment advice."
        />
        <HeartDiligencePanel workspace="research" />
        <CatalyticVehiclesPanel />
      </MotionSection>

      <MotionSection id="impact-assessment" delay={0.2} className={SECTION}>
        <SectionHeader
          title="Measuring What Matters"
          description="Cited burden and penetration context beside verified companies. No composite impact score, and no valuation inferred from a gap."
        />
        <ImpactOpportunityCard />
      </MotionSection>

      <MotionSection
        id="commercialization-readiness"
        delay={0.25}
        className={SECTION}
      >
        <SectionHeader
          title="From Lab to Venture"
          description="Verified company name, sector, and stage for commercialization context. Report context is not turned into a company score."
        />
        <CommercializationReadiness />
      </MotionSection>
    </div>
  );
}
