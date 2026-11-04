"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { getStateName } from "@/lib/geo/states";
import { getCategoryMeta } from "@/lib/categories";
import { findStateByPoint } from "@/lib/geo/geojson";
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
  const [resolved, setResolved] = useState<{
    lat?: number;
    lon?: number;
    name: string | null;
  }>({
    lat: undefined,
    lon: undefined,
    name: null,
  });

  useEffect(() => {
    if (filters.lat === undefined || filters.lon === undefined) {
      return;
    }
    let active = true;
    findStateByPoint(filters.lat, filters.lon)
      .then((state) => {
        if (active) {
          setResolved({
            lat: filters.lat,
            lon: filters.lon,
            name: state?.name ?? null,
          });
        }
      })
      .catch(() => {
        if (active) {
          setResolved({
            lat: filters.lat,
            lon: filters.lon,
            name: null,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [filters.lat, filters.lon]);

  const nearStateName =
    filters.lat !== undefined &&
    filters.lon !== undefined &&
    resolved.lat === filters.lat &&
    resolved.lon === filters.lon
      ? resolved.name
      : null;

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

  // 4. Near Location chip (append state name if point resolves)
  if (filters.lat !== undefined && filters.lon !== undefined) {
    const radius = filters.r ?? 10;
    const locationSuffix = nearStateName ? ` · ${nearStateName}` : "";
    chips.push({
      id: "chip-near",
      key: "lat",
      label: `Near: ${radius} km of ${filters.lat}, ${filters.lon}${locationSuffix}`,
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
        "w-full flex flex-nowrap md:flex-wrap items-center gap-1.5 overflow-x-auto md:overflow-visible py-1.5 scrollbar-none select-none",
        className
      )}
    >
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-normal bg-transparent border border-line text-fg shrink-0"
        >
          <span>{chip.label}</span>
          <button
            type="button"
            onClick={() => onRemoveFilter(chip.key, chip.subValue)}
            aria-label={chip.ariaLabel}
            className="p-0.5 rounded-full text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </span>
      ))}

      {/* Clear All text button when >= 2 chips */}
      {chips.length >= 2 && (
        <button
          type="button"
          onClick={onClearAll}
          className="text-[13px] text-fg-muted hover:text-fg hover:underline transition-colors shrink-0 px-2 py-1 cursor-pointer"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
