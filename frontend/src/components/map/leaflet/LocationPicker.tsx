"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { LocationPickerInnerProps, MapMarkerItem } from "./LocationPickerInner";
import { cn } from "@/lib/cn";

function LocationPickerSkeleton({
  height = 360,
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
      aria-label="Loading interactive map"
    >
      <Loader2 className="w-6 h-6 animate-spin text-accent" />
      <span className="text-xs">Loading map...</span>
    </div>
  );
}

const DynamicLocationPicker = dynamic(
  () => import("./LocationPickerInner"),
  {
    ssr: false,
    loading: () => <LocationPickerSkeleton />,
  }
);

export function LocationPicker(props: LocationPickerInnerProps) {
  return <DynamicLocationPicker {...props} />;
}

export { LocationPickerSkeleton };
export type { LocationPickerInnerProps, MapMarkerItem };

