"use client";

import React, { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { geoMercator, geoPath } from "d3-geo";
import { loadIndiaGeoJSON, type StateFeatureCollection, type StateFeature } from "@/lib/geo/geojson";
import {
  getStateName,
  isSmallRegion,
  SMALL_REGION_CODES,
  getStateByCode,
  type IndianStateMeta,
} from "@/lib/geo/states";
import { computeShadingBuckets, SHADING_ALPHAS } from "@/lib/geo/shading";
import { StateTooltip } from "./StateTooltip";
import { StatePanel } from "./StatePanel";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { StateList } from "./StateList";
import { cn } from "@/lib/cn";

export interface IndiaMapProps {
  mode?: "select" | "static";
  counts?: Record<string, number> | null;
  selectedCode?: string | null;
  onSelect?: (code: string) => void;
  onHover?: (code: string | null) => void;
  className?: string;
}

export function IndiaMap({
  mode = "select",
  counts,
  selectedCode,
  onSelect,
  onHover,
  className,
}: IndiaMapProps) {
  const [geoData, setGeoData] = useState<StateFeatureCollection | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Hover state for tooltip (desktop)
  const [hoveredState, setHoveredState] = useState<{
    code: string;
    name: string;
    count?: number;
    x: number;
    y: number;
  } | null>(null);

  // Active touched state for touch panel (mobile/touch devices)
  const [touchedState, setTouchedState] = useState<{
    code: string;
    name: string;
    count?: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const isSelectMode = mode === "select";

  const fetchMapData = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    loadIndiaGeoJSON()
      .then((data) => {
        setGeoData(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        setLoadError(err.message || "Failed to load map data");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    loadIndiaGeoJSON()
      .then((data) => {
        if (!active) return;
        setGeoData(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setLoadError(err.message || "Failed to load map data");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Detect whether device supports hover
  const isHoverCapable = useMemo(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(hover: hover)").matches;
  }, []);

  // Compute quantile shading buckets
  const { getBucket, hasNonZero } = useMemo(() => {
    return computeShadingBuckets(counts);
  }, [counts]);

  // Width and height of the map coordinate system
  const width = 500;
  const height = 580;

  // D3 path generator
  const { pathGenerator } = useMemo(() => {
    if (!geoData) return { pathGenerator: null };
    const proj = geoMercator().fitSize([width, height], geoData);
    const path = geoPath().projection(proj);
    return { pathGenerator: path };
  }, [geoData]);

  // Small region entities for chip shortcuts
  const smallRegions = useMemo(() => {
    return SMALL_REGION_CODES.map((code) => getStateByCode(code)).filter(
      (s): s is IndianStateMeta => s !== undefined
    );
  }, []);

  // Handle state click / tap
  const handleStateInteraction = useCallback(
    (code: string, name: string) => {
      if (!isSelectMode) return;

      const count = counts?.[code] ?? 0;

      // On touch devices (no hover capability), first tap opens touch panel
      if (!isHoverCapable) {
        setTouchedState({ code, name, count });
      } else {
        // Desktop click selects immediately
        onSelect?.(code);
      }
    },
    [isSelectMode, isHoverCapable, counts, onSelect]
  );

  // Loading state (skeleton with matching 500:580 aspect ratio to prevent layout shift)
  if (loading) {
    return (
      <div
        className={cn(
          "w-full max-w-[500px] mx-auto aspect-[500/580] flex flex-col items-center justify-center p-4",
          className
        )}
      >
        <Skeleton className="w-full h-full rounded-[--radius-card]" />
      </div>
    );
  }

  // Error state: ErrorState with "Try again" button, plus StateList as full fallback
  if (loadError || !geoData || !pathGenerator) {
    return (
      <div className={cn("w-full flex flex-col gap-6 py-6", className)}>
        <ErrorState
          title="Could not load map"
          message={loadError || "An error occurred while loading geographic boundaries."}
          onRetry={fetchMapData}
        />
        {isSelectMode && (
          <div className="mt-4">
            <h4 className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-2">
              Select a state from the list:
            </h4>
            <StateList
              selectedCode={selectedCode}
              counts={counts}
              onSelect={onSelect}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full flex flex-col items-center select-none", className)}
      onMouseLeave={() => {
        setHoveredState(null);
        onHover?.(null);
      }}
    >
      {/* SVG Map Container */}
      <div className="relative w-full max-w-[500px] aspect-[500/580] flex items-center justify-center">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          aria-hidden={!isSelectMode}
          className="w-full h-auto drop-shadow-sm overflow-visible"
        >
          <g>
            {geoData.features.map((feature: StateFeature, idx: number) => {
              const code = feature.properties.code;
              const name = feature.properties.name || getStateName(code);
              const d = pathGenerator(feature);
              if (!d) return null;

              const isSelected = selectedCode?.toUpperCase() === code.toUpperCase();
              const isTouched = touchedState?.code.toUpperCase() === code.toUpperCase();
              const isSmall = isSmallRegion(code);

              // Shading calculation
              const count = counts?.[code];
              const bucket = getBucket(count);

              // Accessibility label
              const countText =
                count !== undefined
                  ? count === 1
                    ? "1 issue"
                    : `${count} issues`
                  : null;
              const ariaLabel = countText ? `${name}, ${countText}` : name;

              // Color styles
              // Base fill: #181C22 (surface-2); with counts, single-hue ramp alpha 0.18 -> 0.65
              const fill = isSelected || isTouched
                ? "rgba(255, 122, 26, 0.35)"
                : bucket.alpha > 0
                ? bucket.fill
                : "#181C22";

              const stroke = isSelected || isTouched
                ? "#FF7A1A"
                : "#333B46";

              const strokeWidth = isSelected || isTouched ? 1.6 : 0.6;

              return (
                <g key={code || idx} className="outline-none">
                  {/* Invisible 12px hit stroke for small regions to ensure easy clickability */}
                  {isSelectMode && isSmall && (
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={12}
                      className="cursor-pointer pointer-events-stroke"
                      onClick={() => handleStateInteraction(code, name)}
                    />
                  )}

                  {/* Main State Path */}
                  <path
                    d={d}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    role={isSelectMode ? "button" : undefined}
                    tabIndex={isSelectMode ? 0 : undefined}
                    aria-label={isSelectMode ? ariaLabel : undefined}
                    aria-pressed={isSelectMode ? isSelected : undefined}
                    className={cn(
                      "transition-colors duration-150",
                      isSelectMode && [
                        "cursor-pointer focus-visible:outline-none",
                        "hover:stroke-accent hover:stroke-[1.2px]",
                        !isSelected && !isTouched && "hover:fill-accent-soft",
                        "focus-visible:stroke-accent focus-visible:stroke-[1.6px]",
                      ]
                    )}
                    onClick={() => handleStateInteraction(code, name)}
                    onKeyDown={(e) => {
                      if (!isSelectMode) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect?.(code);
                      }
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelectMode || !isHoverCapable) return;
                      onHover?.(code);
                      setHoveredState({
                        code,
                        name,
                        count,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    onMouseMove={(e) => {
                      if (!isSelectMode || !isHoverCapable) return;
                      setHoveredState((prev) =>
                        prev
                          ? { ...prev, x: e.clientX, y: e.clientY }
                          : { code, name, count, x: e.clientX, y: e.clientY }
                      );
                    }}
                    onMouseLeave={() => {
                      if (!isSelectMode || !isHoverCapable) return;
                      setHoveredState(null);
                      onHover?.(null);
                    }}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Floating Tooltip for Desktop */}
        {isSelectMode && isHoverCapable && hoveredState && (
          <StateTooltip
            name={hoveredState.name}
            count={hoveredState.count}
            x={hoveredState.x}
            y={hoveredState.y}
            visible={Boolean(hoveredState)}
          />
        )}
      </div>

      {/* Shading Legend (Shown only when counts is provided) */}
      {isSelectMode && counts && hasNonZero && (
        <div
          role="region"
          aria-label="Issue count legend"
          className="mt-3 flex items-center justify-center gap-2 text-xs text-fg-muted select-none"
        >
          <span className="text-[11px] font-medium">fewer issues</span>
          <div className="flex items-center gap-1">
            {SHADING_ALPHAS.map((alpha, idx) => (
              <div
                key={idx}
                className="w-4 h-3 rounded-[3px] border border-line-strong"
                style={{ backgroundColor: `rgba(255, 122, 26, ${alpha})` }}
              />
            ))}
          </div>
          <span className="text-[11px] font-medium">more issues</span>
        </div>
      )}

      {/* Small Regions Chips (Section 9) */}
      {isSelectMode && (
        <div className="mt-4 w-full flex flex-col items-center gap-1.5">
          <span className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">
            Small regions
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-[460px]">
            {smallRegions.map((region) => {
              const isSelected = selectedCode?.toUpperCase() === region.code;
              const count = counts?.[region.code];
              const chipLabel =
                count !== undefined
                  ? `${region.name} (${count})`
                  : region.name;

              return (
                <button
                  key={region.code}
                  type="button"
                  onClick={() => onSelect?.(region.code)}
                  aria-pressed={isSelected}
                  aria-label={`Select ${region.name}`}
                  className={cn(
                    "px-2.5 py-1 text-xs rounded-full border transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                    isSelected
                      ? "bg-accent text-accent-fg border-accent font-semibold"
                      : "bg-surface-2 border-line text-fg hover:bg-surface-3 hover:border-line-strong"
                  )}
                >
                  {chipLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Touch Device StatePanel (Bottom card triggered on first tap) */}
      {isSelectMode && !isHoverCapable && touchedState && (
        <div className="mt-4 w-full max-w-[420px]">
          <StatePanel
            stateCode={touchedState.code}
            stateName={touchedState.name}
            count={touchedState.count}
            onSelect={(code) => {
              setTouchedState(null);
              onSelect?.(code);
            }}
            onClose={() => setTouchedState(null)}
          />
        </div>
      )}
    </div>
  );
}

