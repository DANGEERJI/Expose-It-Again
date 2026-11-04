import React from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

export interface PostCardSkeletonProps {
  className?: string;
  variant?: "default" | "compact";
}

export function PostCardSkeleton({
  className,
  variant = "default",
}: PostCardSkeletonProps) {
  const isCompact = variant === "compact";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "w-full px-4 py-3 sm:px-5 border-b border-line flex gap-3 sm:gap-4 select-none",
        isCompact && "py-2",
        className
      )}
    >
      {/* Left Avatar circle */}
      <div className="shrink-0 pt-0.5">
        <Skeleton className="w-9 h-9 md:w-10 md:h-10 rounded-full" />
      </div>

      {/* Right Column */}
      <div className="flex-1 min-w-0 space-y-2">
        {/* Meta line */}
        <div className="flex items-center gap-2">
          <Skeleton className="w-24 h-3.5" />
          <Skeleton className="w-12 h-3.5" />
        </div>

        {/* Title */}
        <div className="space-y-1">
          <Skeleton className="w-11/12 h-4.5" />
          <Skeleton className="w-2/3 h-4.5" />
        </div>

        {/* Description */}
        <div className="space-y-1">
          <Skeleton className="w-full h-3.5" />
          <Skeleton className="w-4/5 h-3.5" />
        </div>

        {/* Context line */}
        <div className="flex items-center gap-3 pt-0.5">
          <Skeleton className="w-16 h-3.5 rounded-full" />
          <Skeleton className="w-20 h-3.5 rounded-full" />
        </div>

        {/* Action row */}
        <div className="flex items-center justify-between max-w-[22rem] pt-1">
          <Skeleton className="w-14 h-8 rounded-full" />
          <Skeleton className="w-14 h-8 rounded-full" />
          {!isCompact && <Skeleton className="w-14 h-8 rounded-full" />}
        </div>
      </div>
    </div>
  );
}
