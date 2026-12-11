"use client";

import { HubRecordToolsView } from "@/components/twenty-first/HubRecordToolsView";
import { useTwentyFirstFacts } from "@/components/twenty-first/useTwentyFirstFacts";

export default function HubRecordTools() {
  const facts = useTwentyFirstFacts();
  return <HubRecordToolsView facts={facts} />;
}
