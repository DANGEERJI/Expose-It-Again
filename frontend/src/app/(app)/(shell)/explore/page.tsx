"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Segmented, type SegmentOption } from "@/components/ui/Segmented";
import { ExploreNearView } from "@/components/explore/ExploreNearView";
import { ExploreStateView } from "@/components/explore/ExploreStateView";
import { Skeleton } from "@/components/ui/Skeleton";
import { MapPin, Map } from "lucide-react";

type ExploreView = "near" | "state";

const VIEW_OPTIONS: readonly SegmentOption<ExploreView>[] = [
  {
    value: "near",
    label: "Near a place",
    icon: MapPin,
  },
  {
    value: "state",
    label: "By state",
    icon: Map,
  },
];

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const viewParam = searchParams.get("view");
  const currentView: ExploreView = viewParam === "state" ? "state" : "near";

  const handleViewChange = (newView: ExploreView) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", newView);
    router.push(`/explore?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="w-full max-w-[85rem] mx-auto px-4 py-6 md:py-8 flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            Explore issues
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            Discover civic reports near your location or browse by state across India.
          </p>
        </div>

        {/* View Switcher: Segmented Near a place | By state */}
        <Segmented<ExploreView>
          options={VIEW_OPTIONS}
          value={currentView}
          onChange={handleViewChange}
          size="md"
          ariaLabel="Explore view selection"
        />
      </div>

      {/* View Content */}
      {currentView === "near" ? (
        <ExploreNearView />
      ) : (
        <ExploreStateView />
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-[85rem] mx-auto px-4 py-8 flex flex-col gap-6">
          <Skeleton className="h-10 w-48 rounded-[--radius-btn]" />
          <Skeleton className="h-[400px] w-full rounded-[--radius-card]" />
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
