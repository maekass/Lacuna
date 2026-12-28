import { Suspense } from "react";
import DealsPage from "@/app/sections/DealsPage";
import CitationCoveragePanel from "@/components/deals/CitationCoveragePanel";
import CoverageGapPanel from "@/components/deals/CoverageGapPanel";
import PostCloseLedger from "@/components/deals/PostCloseLedger";
import {
  citationCoverage,
  untransactedCompanySources,
} from "@/lib/deals/citationCoverage";
import { buildCoverageGapList, publicationDay } from "@/lib/deals/coverageGaps";
import { buildPostCloseLedger } from "@/lib/deals/postCloseLedger";
import { regulatoryCoverageSentence } from "@/lib/deals/regulatoryCoverage";
import AcquirerFilteredDirectory from "@/components/deals/AcquirerFilteredDirectory";
import VerifiedDealDirectory from "@/components/deals/VerifiedDealDirectory";
import JsonLdScript from "@/components/seo/JsonLdScript";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { workspaceDealLinks } from "@/lib/deals/verifiedDealLinks";
import { DEALS_PAGE } from "@/lib/seo/pageCopy";
import { publicPageMetadata } from "@/lib/seo/publicMetadata";
import { buildWorkspaceCollectionJsonLd } from "@/lib/seo/structuredData";

export const revalidate = 86_400;

export const metadata = publicPageMetadata(DEALS_PAGE);

export default async function Page() {
  const { full, census } = await getRequestDatasetSnapshot();
  const deals = workspaceDealLinks(full, "med_biotech");
  const coverage = citationCoverage(full);
  const unresolvedDeals = full.acquisitions
    .filter((acq) => coverage.unresolvedDeals.includes(acq.id))
    .map((acq) => ({ id: acq.id, label: acq.targetName }));
  return (
    <>
      <JsonLdScript
        data={buildWorkspaceCollectionJsonLd(census, "med_biotech", "/deals")}
      />
      <DealsPage
        citationCoverage={
          <>
            <CitationCoveragePanel
              coverage={coverage}
              unresolvedDeals={unresolvedDeals}
              companies={untransactedCompanySources(full)}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              {regulatoryCoverageSentence(full.acquisitions)}
            </p>
          </>
        }
        coverageGaps={
          <CoverageGapPanel
            gaps={buildCoverageGapList(full.acquisitions, publicationDay())}
          />
        }
        postCloseLedger={
          <PostCloseLedger ledger={buildPostCloseLedger(full)} />
        }
        dealDirectory={
          <Suspense
            fallback={
              <VerifiedDealDirectory
                heading="Verified transactions"
                summary="Newest announcement first. Each name opens that dossier."
                links={deals}
              />
            }
          >
            <AcquirerFilteredDirectory
              heading="Verified transactions"
              summary="Newest announcement first. Each name opens that dossier."
              links={deals}
            />
          </Suspense>
        }
      />
    </>
  );
}
