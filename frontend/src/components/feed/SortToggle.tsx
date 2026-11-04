"use client";

import React, { useEffect } from "react";
import { cn } from "@/lib/cn";
import type { SortOption } from "@/lib/filters";

export interface SortToggleProps {
  sort?: SortOption;
  hasSearchQuery?: boolean;
  onChange: (sort: SortOption) => void;
  className?: string;
}

export function SortToggle({
  sort = "latest",
  hasSearchQuery = false,
  onChange,
  className,
}: SortToggleProps) {
  // If search query is cleared while on relevance, fallback to latest
  useEffect(() => {
    if (!hasSearchQuery && sort === "relevance") {
      onChange("latest");
    }
  }, [hasSearchQuery, sort, onChange]);

  const options: { value: SortOption; label: string }[] = hasSearchQuery
    ? [
        { value: "relevance", label: "Relevance" },
        { value: "latest", label: "Latest" },
        { value: "top", label: "Top" },
      ]
    : [
        { value: "latest", label: "Latest" },
        { value: "top", label: "Top" },
      ];

  const currentSort = !hasSearchQuery && sort === "relevance" ? "latest" : sort;

  return (
    <div
      role="radiogroup"
      aria-label="Sort issues by"
      className={cn(
        "inline-flex items-center p-1 rounded-[--radius-control] border border-line bg-surface-2/80 select-none",
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = currentSort === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(opt.value)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-[--radius-control] transition-all duration-150",
              "focus-visible:outline-2 focus-visible:outline-accent",
              isSelected
                ? "bg-surface text-accent font-semibold"
                : "text-fg-muted hover:text-fg hover:bg-surface-3/50"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
