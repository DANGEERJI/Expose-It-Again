"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useStatesSummary } from "@/lib/hooks/useStatesSummary";
import { getStateName } from "@/lib/geo/states";
import { StateList } from "@/components/map/StateList";
import { StatePanel } from "@/components/map/StatePanel";
import { Skeleton } from "@/components/ui/Skeleton";

// Dynamic import for IndiaMap to avoid SSR issues with d3/DOM
const IndiaMap = dynamic(
  () => import("@/components/map/IndiaMap").then((mod) => mod.IndiaMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full max-w-[620px] aspect-[500/580] flex items-center justify-center p-4">
        <Skeleton className="w-full h-full rounded-[--radius-card]" />
      </div>
    ),
  }
);

export function ExploreStateView() {
  const router = useRouter();
  const { countsByCode } = useStatesSummary();

  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const handleStateClick = (code: string) => {
    setSelectedCode(code);
  };

  const handleSeeIssues = (code: string) => {
    router.push(`/dashboard?state=${encodeURIComponent(code)}`);
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Grid: Map + Selected State Panel on Left / Top, StateList on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Map Column */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col items-center gap-4">
          <div className="w-full max-w-[640px] flex justify-center">
            <IndiaMap
              counts={countsByCode}
              selectedCode={selectedCode}
              onSelect={handleStateClick}
              showLegend={true}
            />
          </div>

          {/* Selected State Floating Panel */}
          {selectedCode && (
            <div className="w-full max-w-[500px]">
              <StatePanel
                stateCode={selectedCode}
                stateName={getStateName(selectedCode)}
                count={countsByCode[selectedCode] ?? 0}
                onSelect={handleSeeIssues}
                onClose={() => setSelectedCode(null)}
              />
            </div>
          )}
        </div>

        {/* State List Column */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-3">
          <div className="border border-line rounded-[--radius-card] bg-surface p-4">
            <StateList
              selectedCode={selectedCode}
              counts={countsByCode}
              onSelect={handleStateClick}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
