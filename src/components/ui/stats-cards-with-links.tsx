"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { ModelProvenanceHint } from "@/components/ui/ModelProvenanceHint";
import type { ModelProvenance } from "@/lib/provenance/modelProvenance";

export interface StatsCardLinkItem {
  name: string;
  /** Full definition, available on hover. The visible name stays short. */
  detail?: string;
  value: string;
  href: string;
  linkLabel?: string;
  /** Shown only when the caller has a measured delta. */
  change?: string;
  changeType?: "positive" | "negative";
  model?: ModelProvenance;
}

interface StatsCardsWithLinksProps {
  items: readonly StatsCardLinkItem[];
  className?: string;
  /**
   * `joined` is one bordered strip: flush cells, no shadow.
   * `cards` keeps separate panels.
   */
  layout?: "cards" | "joined";
}

function changeClass(changeType: StatsCardLinkItem["changeType"]): string {
  return changeType === "negative"
    ? "text-red-700 dark:text-red-500"
    : "text-emerald-700 dark:text-emerald-500";
}

/**
 * Linked metric cards. Values come from the caller. This file does not
 * ship a sample revenue, user, or growth series.
 */
export default function StatsCardsWithLinks({
  items,
  className,
  layout = "cards",
}: StatsCardsWithLinksProps) {
  const joined = layout === "joined";
  return (
    <div
      className={cn(
        joined
          ? "grid w-full grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-4"
          : "grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      {items.map((item) => {
        const card = (
          <Card
            key={item.name}
            className={cn(
              "gap-0 p-0",
              joined &&
                "h-full rounded-none border-0 bg-background shadow-none",
            )}
          >
            <CardContent className="p-6">
              <dl>
                <div className="flex items-start justify-between gap-2">
                  <dt
                    className="lacuna-kicker text-muted-foreground"
                    title={item.detail}
                  >
                    {item.name}
                  </dt>
                  {item.change
                    ? (
                      <dd
                        className={cn(
                          "text-sm font-medium",
                          changeClass(item.changeType),
                        )}
                      >
                        {item.change}
                      </dd>
                    )
                    : null}
                </div>
                <dd className="mt-1 text-3xl font-semibold text-foreground">
                  {item.value}
                </dd>
              </dl>
            </CardContent>
            <CardFooter className="justify-end border-border p-0">
              <Link
                href={item.href}
                className="inline-flex items-center gap-1 px-6 py-3 font-label text-sm font-medium text-primary hover:text-primary/90"
              >
                {item.linkLabel ?? "View more"}
                <ArrowRight aria-hidden="true" />
              </Link>
            </CardFooter>
          </Card>
        );
        if (!item.model) return card;
        return (
          <ModelProvenanceHint key={item.name} model={item.model}>
            {card}
          </ModelProvenanceHint>
        );
      })}
    </div>
  );
}
