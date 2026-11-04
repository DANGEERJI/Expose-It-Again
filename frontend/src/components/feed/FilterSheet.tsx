"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  X,
  SlidersHorizontal,
  MapPin,
  Map,
  Compass,
  RotateCcw,
  Check,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { StateList } from "@/components/map/StateList";
import { CATEGORIES } from "@/lib/categories";
import { getStateName } from "@/lib/geo/states";
import { useGeolocation } from "@/lib/hooks/useGeolocation";
import type { FeedFilters } from "@/lib/filters";
import type { PostCategory } from "@/lib/types";

// Dynamic import of IndiaMap only when Map Dialog is opened
const DynamicIndiaMap = dynamic(
  () => import("@/components/map/IndiaMap").then((mod) => mod.IndiaMap),
  { ssr: false }
);

export interface FilterSheetProps {
  filters: FeedFilters;
  onApply: (draftFilters: FeedFilters) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FilterSheet({
  filters,
  onApply,
  open,
  onOpenChange,
}: FilterSheetProps) {
  // Local draft state for filters
  const [draft, setDraft] = useState<FeedFilters>(() => ({ ...filters }));
  const [prevFilters, setPrevFilters] = useState(filters);
  const [isMapDialogOpen, setIsMapDialogOpen] = useState(false);
  const { error: geoError, loading: isLocating, requestLocation } = useGeolocation();

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDraft({ ...filters });
      setPrevFilters(filters);
    }
  }

  // Sync draft during render when external filters change
  if (prevFilters !== filters) {
    setPrevFilters(filters);
    setDraft({ ...filters });
  }

  // Handle Category Toggle in Draft
  const toggleCategory = (cat: PostCategory) => {
    setDraft((prev) => {
      const current = prev.cat || [];
      const next = current.includes(cat)
        ? current.filter((c) => c !== cat)
        : [...current, cat];
      return {
        ...prev,
        cat: next.length > 0 ? next : undefined,
      };
    });
  };

  // Handle Location from Geolocation Hook
  const handleUseMyLocation = () => {
    requestLocation((coords) => {
      setDraft((prev) => ({
        ...prev,
        lat: coords.lat,
        lon: coords.lon,
        r: prev.r || 10,
      }));
    });
  };

  const handleRemoveLocation = () => {
    setDraft((prev) => {
      const next = { ...prev };
      delete next.lat;
      delete next.lon;
      delete next.r;
      return next;
    });
  };

  // Reset Draft
  const handleReset = () => {
    setDraft({
      q: filters.q, // keep search query if present
      sort: filters.q ? "relevance" : "latest",
    });
  };

  // Apply Draft
  const handleApply = () => {
    onApply(draft);
    onOpenChange(false);
  };

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          {/* Overlay */}
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />

          {/* Sheet / Drawer Container */}
          <DialogPrimitive.Content
            aria-describedby="filter-sheet-description"
            className={cn(
              "fixed z-50 bg-surface border-line shadow-[0_12px_40px_rgb(0_0_0_/_0.5)] flex flex-col focus:outline-none",
              // Mobile: Bottom sheet (< md, 85vh)
              "bottom-0 left-0 right-0 max-h-[85vh] rounded-t-[--radius-card] border-t",
              // Desktop & Tablet: Right drawer (>= md, 420px width)
              "md:bottom-0 md:top-0 md:left-auto md:right-0 md:max-h-none md:w-[clamp(22rem,30vw,30rem)] md:rounded-none md:border-l md:border-t-0",
              "data-[state=open]:animate-in data-[state=closed]:animate-out",
              "data-[state=closed]:slide-out-to-bottom md:data-[state=closed]:slide-out-to-right",
              "data-[state=open]:slide-in-from-bottom md:data-[state=open]:slide-in-from-right"
            )}
          >
            {/* Visual Drag Handle on Mobile */}
            <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-12 h-1.5 rounded-full bg-line-strong select-none" />
            </div>

            {/* Header */}
            <div className="px-5 py-4 border-b border-line flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-accent" />
                <DialogPrimitive.Title className="text-base font-semibold text-fg">
                  Filters
                </DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close className="p-1 rounded-full text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors">
                <X className="w-5 h-5" />
                <span className="sr-only">Close filters</span>
              </DialogPrimitive.Close>
            </div>

            <p id="filter-sheet-description" className="sr-only">
              Filter issues by state, categories, location radius, and sorting.
            </p>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
              {/* 1. STATE SECTION */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">
                    State
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsMapDialogOpen(true)}
                    className="h-7 text-xs text-accent gap-1.5 hover:bg-accent-soft"
                  >
                    <Map className="w-3.5 h-3.5" />
                    <span>Pick on map</span>
                  </Button>
                </div>

                {draft.state ? (
                  <div className="flex items-center justify-between p-2.5 rounded-[--radius-control] bg-surface-2 border border-line">
                    <div className="flex items-center gap-2 text-xs font-medium text-fg">
                      <MapPin className="w-4 h-4 text-accent" />
                      <span>{getStateName(draft.state)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDraft((p) => { const next = { ...p }; delete next.state; return next; })}
                      className="text-xs text-accent hover:underline font-medium"
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-fg-subtle">
                    Showing issues across all of India.
                  </div>
                )}

                {/* State list */}
                <div className="border border-line rounded-[--radius-control] p-2 bg-surface-2/40">
                  <button
                    type="button"
                    onClick={() => setDraft((p) => { const next = { ...p }; delete next.state; return next; })}
                    className={cn(
                      "w-full px-3 py-2 text-xs text-left font-medium rounded-[4px] mb-1 transition-colors flex items-center justify-between",
                      !draft.state
                        ? "bg-accent-soft text-accent font-semibold"
                        : "text-fg hover:bg-surface-3"
                    )}
                  >
                    <span>All India</span>
                    {!draft.state && <Check className="w-3.5 h-3.5 text-accent" />}
                  </button>

                  <StateList
                    selectedCode={draft.state}
                    onSelect={(code) => setDraft((p) => ({ ...p, state: code }))}
                  />
                </div>
              </div>

              {/* 2. CATEGORY SECTION */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">
                  Categories
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const isSelected = draft.cat?.includes(cat.value);
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => toggleCategory(cat.value)}
                        style={
                          isSelected
                            ? {
                                backgroundColor: `${cat.color}24`,
                                borderColor: `${cat.color}80`,
                              }
                            : undefined
                        }
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                          isSelected
                            ? "text-fg font-semibold"
                            : "bg-surface-2 border-line text-fg-muted hover:text-fg hover:border-line-strong"
                        )}
                      >
                        <Icon
                          style={{ color: cat.color }}
                          className="w-3.5 h-3.5"
                        />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. LOCATION SECTION (P4-04a) */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">
                  Location & Radius
                </label>

                {draft.lat !== undefined && draft.lon !== undefined ? (
                  <div className="space-y-3 p-3 rounded-[--radius-control] bg-surface-2 border border-line">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-medium text-fg flex items-center gap-1.5">
                        <Compass className="w-4 h-4 text-accent" />
                        <span>
                          {draft.lat}, {draft.lon}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveLocation}
                        className="text-xs text-accent hover:underline font-medium"
                      >
                        Remove location
                      </button>
                    </div>

                    {/* Radius Slider with live label */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between text-xs text-fg-muted font-medium">
                        <span>Search radius</span>
                        <span className="text-accent font-semibold">
                          {draft.r ?? 10} km
                        </span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="100"
                        step="1"
                        value={draft.r ?? 10}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            r: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-accent cursor-pointer"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleUseMyLocation}
                      disabled={isLocating}
                      className="w-full justify-center gap-2"
                    >
                      {isLocating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Compass className="w-4 h-4 text-accent" />
                      )}
                      <span>Use my location</span>
                    </Button>

                    {geoError && (
                      <div className="flex items-center gap-1.5 text-xs text-warning">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{geoError}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 4. SORT SECTION */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">
                  Sort
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, sort: "latest" }))}
                    className={cn(
                      "py-2 px-3 rounded-[--radius-control] text-xs font-medium border text-center transition-colors",
                      draft.sort === "latest" || (!draft.sort && !draft.q)
                        ? "bg-accent-soft border-accent text-accent font-semibold"
                        : "bg-surface-2 border-line text-fg-muted hover:text-fg"
                    )}
                  >
                    Latest
                  </button>

                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, sort: "top" }))}
                    className={cn(
                      "py-2 px-3 rounded-[--radius-control] text-xs font-medium border text-center transition-colors",
                      draft.sort === "top"
                        ? "bg-accent-soft border-accent text-accent font-semibold"
                        : "bg-surface-2 border-line text-fg-muted hover:text-fg"
                    )}
                  >
                    Top
                  </button>
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="px-5 py-4 border-t border-line bg-surface flex items-center justify-between gap-3 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={handleReset}
                className="gap-1.5 text-fg-muted hover:text-fg"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </Button>

              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleApply}
                className="px-6 font-semibold"
              >
                Show results
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Map Dialog for "Pick on map" */}
      <DialogPrimitive.Root
        open={isMapDialogOpen}
        onOpenChange={setIsMapDialogOpen}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs transition-opacity data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby="map-dialog-description"
            className="fixed left-1/2 top-1/2 z-60 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-xl max-h-[90vh] overflow-y-auto bg-surface border border-line rounded-[--radius-card] p-5 shadow-[0_12px_40px_rgb(0_0_0_/_0.5)] focus:outline-none"
          >
            <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
              <DialogPrimitive.Title className="text-base font-semibold text-fg">
                Pick a State
              </DialogPrimitive.Title>
              <DialogPrimitive.Close className="p-1 rounded-full text-fg-muted hover:text-fg">
                <X className="w-5 h-5" />
              </DialogPrimitive.Close>
            </div>

            <p id="map-dialog-description" className="sr-only">
              Interactive map of India to select a state for filtering issues.
            </p>

            <DynamicIndiaMap
              mode="select"
              selectedCode={draft.state}
              onSelect={(code) => {
                setDraft((p) => ({ ...p, state: code }));
                setIsMapDialogOpen(false);
              }}
            />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
