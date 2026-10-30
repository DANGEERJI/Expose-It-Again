"use client";

import React from "react";
import dynamic from "next/dynamic";
import { MapPin, Loader2 } from "lucide-react";
import type { LocationMiniMapInnerProps } from "./LocationMiniMapInner";
import { cn } from "@/lib/cn";

function LocationMiniMapSkeleton({
  height = 200,
  className,
}: {
  height?: number | string;
  className?: string;
}) {
  return (
    <div
      style={{ height }}
      className={cn(
        "w-full bg-surface-2/60 animate-pulse flex flex-col items-center justify-center gap-2 text-fg-subtle border border-line rounded-[--radius-card]",
        className
      )}
      aria-label="Loading map"
    >
      <Loader2 className="w-5 h-5 animate-spin text-accent" />
      <span className="text-xs">Loading map...</span>
    </div>
  );
}

const DynamicLocationMiniMap = dynamic(
  () => import("./LocationMiniMapInner"),
  {
    ssr: false,
    loading: () => <LocationMiniMapSkeleton />,
  }
);

export function LocationMiniMap(props: LocationMiniMapInnerProps) {
  return <DynamicLocationMiniMap {...props} />;
}

export { LocationMiniMapSkeleton };
