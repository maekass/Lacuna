import type { VerifiedDataset } from "@/lib/data/datasetTypes";
import {
  CITATION_SIDECAR,
  companyCitations,
  dealCitations,
} from "./citationSidecar";
import {
  companyFieldCitations,
  companyLinks,
  dealFieldCitations,
  dealLinks,
  type ResolvedLink,
} from "./fieldCitations";

export interface CitationCoverage {
  readonly checkedOn: string;
  readonly deals: number;
  readonly linkedDeals: number;
  readonly companies: number;
  readonly linkedCompanies: number;
  readonly fields: number;
  readonly linkedFields: number;
  readonly unresolvedDeals: readonly string[];
  readonly unlinkedCompanies: readonly string[];
}

export interface CompanySourceEntry {
  readonly id: string;
  readonly name: string;
  readonly link?: ResolvedLink;
  readonly linkedFields: readonly {
    field: string;
    label: string;
    url: string;
  }[];
  readonly coverage: string;
  readonly unresolved?: string;
}

/** How many deals, companies, and stored fields have a public URL. */
export function citationCoverage(dataset: VerifiedDataset): CitationCoverage {
  const linkedDeals = dataset.acquisitions.filter((acq) =>
    dealLinks(acq).length > 0
  );
  const unlinked = dataset.companies.filter((company) =>
    companyLinks(company, dataset.acquisitions).length === 0
  );
  const rows = [
    ...dataset.acquisitions.flatMap(dealFieldCitations),
    ...dataset.companies.flatMap(companyFieldCitations),
  ];
  return {
    checkedOn: CITATION_SIDECAR.checkedOn,
    deals: dataset.acquisitions.length,
    linkedDeals: linkedDeals.length,
    companies: dataset.companies.length,
    linkedCompanies: dataset.companies.length - unlinked.length,
    fields: rows.length,
    linkedFields: rows.filter((item) => item.link).length,
    unresolvedDeals: dataset.acquisitions
      .filter((acq) => dealCitations(acq.id).unresolved)
      .map((acq) => acq.id),
    unlinkedCompanies: unlinked.map((company) => company.id),
  };
}

/** Source entry for every company that is not the target of a stored deal. */
export function untransactedCompanySources(
  dataset: VerifiedDataset,
): CompanySourceEntry[] {
  const targets = new Set(dataset.acquisitions.map((acq) => acq.targetId));
  return dataset.companies
    .filter((company) => !targets.has(company.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((company) => {
      const fields = companyFieldCitations(company);
      const linkedFields = fields.flatMap((item) =>
        item.link
          ? [{ field: item.field, label: item.label, url: item.link.url }]
          : []
      );
      return {
        id: company.id,
        name: company.name,
        link: companyLinks(company, [])[0],
        linkedFields,
        coverage: `${linkedFields.length} of ${fields.length} fields linked`,
        unresolved: companyCitations(company.id).unresolved?.note,
      };
    });
}

/** One sentence describing citation coverage. */
export function citationCoverageSentence(coverage: CitationCoverage): string {
  const format = (value: number) => value.toLocaleString("en-US");
  return `${format(coverage.linkedDeals)} of ${
    format(coverage.deals)
  } deals and ${format(coverage.linkedCompanies)} of ${
    format(coverage.companies)
  } companies have at least one public URL. ${
    format(coverage.linkedFields)
  } of ${format(coverage.fields)} stored fields have a direct URL.`;
}
