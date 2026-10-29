"use client";

import React from "react";
import { X, RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import { getStateName } from "@/lib/geo/states";
import { getCategoryMeta } from "@/lib/categories";
import type { FeedFilters } from "@/lib/filters";

export interface FilterChipsProps {
  filters: FeedFilters;
  onRemoveFilter: (key: keyof FeedFilters, value?: string) => void;
  onClearAll: () => void;
  className?: string;
}

interface ChipItem {
  id: string;
  key: keyof FeedFilters;
  subValue?: string;
  label: string;
  ariaLabel: string;
}

export function FilterChips({
  filters,
  onRemoveFilter,
  onClearAll,
  className,
}: FilterChipsProps) {
  const chips: ChipItem[] = [];

  // 1. Search Query chip
  if (filters.q) {
    chips.push({
      id: "chip-q",
      key: "q",
      label: `Search: "${filters.q}"`,
      ariaLabel: `Remove search filter: ${filters.q}`,
    });
  }

  // 2. State chip
  if (filters.state) {
    const stateName = getStateName(filters.state);
    chips.push({
      id: `chip-state-${filters.state}`,
      key: "state",
      label: `State: ${stateName}`,
      ariaLabel: `Remove filter State: ${stateName}`,
    });
  }

  // 3. Category chips (one chip per category)
  if (filters.cat && filters.cat.length > 0) {
    for (const cat of filters.cat) {
      const meta = getCategoryMeta(cat);
      const label = meta ? meta.label : cat;
      chips.push({
        id: `chip-cat-${cat}`,
        key: "cat",
        subValue: cat,
        label: `Category: ${label}`,
        ariaLabel: `Remove filter Category: ${label}`,
      });
    }
  }

  // 4. Near Location chip (per P4-04a: "Near: 10 km of 30.77, 76.57")
  if (filters.lat !== undefined && filters.lon !== undefined) {
    const radius = filters.r ?? 10;
    chips.push({
      id: "chip-near",
      key: "lat",
      label: `Near: ${radius} km of ${filters.lat}, ${filters.lon}`,
      ariaLabel: `Remove location filter Near: ${radius} km of ${filters.lat}, ${filters.lon}`,
    });
  }

  if (chips.length === 0) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Active filters"
      className={cn(
        "w-full flex flex-nowrap md:flex-wrap items-center gap-2 overflow-x-auto md:overflow-visible py-1 scrollbar-none select-none",
        className
      )}
    >
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-surface-2 border border-line-strong text-fg shrink-0"
        >
          <span>{chip.label}</span>
          <button
            type="button"
            onClick={() => onRemoveFilter(chip.key, chip.subValue)}
            aria-label={chip.ariaLabel}
            className="p-0.5 rounded-full text-fg-muted hover:text-fg hover:bg-surface-3 transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </span>
      ))}

      {/* Clear All button when >= 2 chips */}
      {chips.length >= 2 && (
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-accent hover:text-accent-hover bg-accent-soft hover:bg-accent/20 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Clear all</span>
        </button>
      )}
    </div>
  );
}
