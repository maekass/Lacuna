import Link from "next/link";
import ReadinessView from "@/components/healthEconomics/ReadinessView";
import { listCatalogReadiness } from "@/lib/healthEconomics/service";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = noindexPageMetadata({
  title: "Health economic evidence readiness",
  description:
    "Required, available, and missing inputs for burden, budget-impact, cost-consequence, and cost-effectiveness cases. Structurally complete is not review approval, and no ratio is computed.",
  path: "/research/health-economics",
});

export default function HealthEconomicsReadinessPage() {
  const records = listCatalogReadiness();
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <p className="text-sm">
        <Link
          href="/research"
          className="font-semibold text-lacuna-plum underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Research workspace
        </Link>
      </p>
      <ReadinessView records={records} />
    </div>
  );
}
