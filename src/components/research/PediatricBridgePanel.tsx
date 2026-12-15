"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { useVerifiedDataset } from "@/lib/data/VerifiedDatasetContext";
import {
  filterPediatricBridgeCompanies,
  PEDIATRIC_BRIDGE_MATCH_LABEL,
} from "@/lib/data/pediatricBridgeFilter";

/**
 * Lists verified companies whose name or description matches the pediatric
 * keyword pattern. The badge is a keyword match. Each row keeps the sector
 * stored on the company.
 */
export default function PediatricBridgePanel() {
  const { verifiedCompanies, verifiedAcquisitions } = useVerifiedDataset();
  const matches = useMemo(
    () =>
      filterPediatricBridgeCompanies(verifiedCompanies).sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
    [verifiedCompanies],
  );
  const dealIdByTarget = useMemo(() => {
    const ids = new Map<string, string>();
    for (const deal of verifiedAcquisitions) {
      if (!ids.has(deal.targetId)) ids.set(deal.targetId, deal.id);
    }
    return ids;
  }, [verifiedAcquisitions]);

  return (
    <Card>
      <CardHeader>
        <CardDescription>
          {PEDIATRIC_BRIDGE_MATCH_LABEL}{" "}
          on the company name and description. The verified sector on each row
          is the sector stored on the company.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {matches.length === 0
          ? (
            <p className="text-sm text-muted-foreground">
              No verified company name or description matches these keywords.
            </p>
          )
          : (
            <ul className="space-y-3">
              {matches.map((company) => {
                const dealId = dealIdByTarget.get(company.id);
                return (
                  <li
                    key={company.id}
                    className="flex flex-col gap-1 border-b border-border pb-3 last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {dealId
                        ? (
                          <Link
                            href={`/deals/${dealId}`}
                            className="font-medium text-foreground underline-offset-2 hover:underline"
                          >
                            {company.name}
                          </Link>
                        )
                        : (
                          <span className="font-medium text-foreground">
                            {company.name}
                          </span>
                        )}
                      <Badge variant="outline">
                        {PEDIATRIC_BRIDGE_MATCH_LABEL}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Verified sector: {company.sector}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
      </CardContent>
    </Card>
  );
}
