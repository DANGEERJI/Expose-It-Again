import React from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

export interface PostCardSkeletonProps {
  className?: string;
}

export function PostCardSkeleton({ className }: PostCardSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "w-full rounded-[--radius-card] border border-line bg-surface/60 p-4 md:p-5 select-none h-full flex flex-col justify-between",
        className
      )}
    >
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Skeleton className="w-9 h-9 rounded-full shrink-0" />
          <div className="space-y-1">
            <Skeleton className="w-24 h-3.5" />
            <Skeleton className="w-16 h-3" />
          </div>
        </div>
        <Skeleton className="w-20 h-5 rounded-full" />
      </div>

      {/* Title */}
      <div className="space-y-1.5 pt-1">
        <Skeleton className="w-11/12 h-5" />
        <Skeleton className="w-3/4 h-5" />
      </div>

      {/* Description */}
      <div className="space-y-1 pt-1">
        <Skeleton className="w-full h-3.5" />
        <Skeleton className="w-full h-3.5" />
        <Skeleton className="w-2/3 h-3.5" />
      </div>

      {/* Categories */}
      <div className="flex gap-2 pt-1">
        <Skeleton className="w-20 h-5 rounded-full" />
        <Skeleton className="w-24 h-5 rounded-full" />
      </div>

      {/* Footer buttons */}
      <div className="mt-auto pt-3 border-t border-line/40 flex items-center justify-between">
        <div className="flex gap-2">
          <Skeleton className="w-16 h-7 rounded-[--radius-control]" />
          <Skeleton className="w-16 h-7 rounded-[--radius-control]" />
        </div>
        <Skeleton className="w-16 h-7 rounded-[--radius-control]" />
      </div>
    </div>
  );
}
