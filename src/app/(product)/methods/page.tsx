import type { Metadata } from "next";
import MethodsPage from "@/app/sections/MethodsPage";
import DataQualitySection from "@/components/DataQualitySection";
import { getRequestDatasetSnapshot } from "@/lib/data/requestDatasetSnapshot";
import { getDatasetChangelog } from "@/lib/data/getDatasetChangelog";

export const revalidate = 86_400;

export const metadata: Metadata = {
  title: "Lacuna · Methods",
  description:
    "Record-quality grades, observed sector composition, and announcement timing from the verified women's health M&A dataset.",
  alternates: { canonical: "/methods" },
};

export default async function Page() {
  const { full } = await getRequestDatasetSnapshot();
  const changelog = getDatasetChangelog(full);
  return (
    <MethodsPage changelog={changelog} dataQuality={<DataQualitySection />} />
  );
}
