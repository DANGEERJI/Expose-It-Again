"use client";

import React, { useState, useEffect } from "react";
import { LocationPicker } from "@/components/map/leaflet";
import { useGeolocation } from "@/lib/hooks/useGeolocation";
import { findStateByPoint } from "@/lib/geo/geojson";
import { MapPin, Navigation, AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export interface LocationFieldProps {
  value: { lat: number; lon: number } | null;
  onChange: (coords: { lat: number; lon: number } | null) => void;
  onStateResolved?: (state: { code: string; name: string } | null, isOutsideIndia: boolean) => void;
  error?: string;
  disabled?: boolean;
}

export function LocationField({
  value,
  onChange,
  onStateResolved,
  error,
  disabled = false,
}: LocationFieldProps) {
  const [resolvedState, setResolvedState] = useState<{ code: string; name: string } | null>(null);
  const [isOutsideIndia, setIsOutsideIndia] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [prevValue, setPrevValue] = useState(value);

  const {
    requestLocation,
    loading: isLocating,
    error: geoError,
    status: geoStatus,
  } = useGeolocation();

  // Reset state during render if value becomes null, or start resolving
  if (value !== prevValue) {
    setPrevValue(value);
    if (!value) {
      setResolvedState(null);
      setIsOutsideIndia(false);
      setIsResolving(false);
      onStateResolved?.(null, false);
    } else {
      setIsResolving(true);
    }
  }

  useEffect(() => {
    if (!value) return;
    let active = true;
    findStateByPoint(value.lat, value.lon)
      .then((state) => {
        if (!active) return;
        if (state) {
          setResolvedState(state);
          setIsOutsideIndia(false);
          onStateResolved?.(state, false);
        } else {
          setResolvedState(null);
          setIsOutsideIndia(true);
          onStateResolved?.(null, true);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error("Failed to resolve state for coordinates:", err);
      })
      .finally(() => {
        if (active) setIsResolving(false);
      });
    return () => {
      active = false;
    };
  }, [value, onStateResolved]);

  const handleMapChange = (coords: { lat: number; lon: number }) => {
    if (disabled) return;
    onChange(coords);
  };

  const handleUseMyLocation = () => {
    if (disabled || isLocating) return;
    requestLocation((coords) => {
      onChange(coords);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-fg flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-accent" />
          Location <span className="text-accent">*</span>
        </label>

        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={disabled || isLocating}
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[--radius-btn] text-xs font-medium border border-line bg-surface text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
            (disabled || isLocating) && "opacity-50 cursor-not-allowed"
          )}
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
          ) : (
            <Navigation className="w-3.5 h-3.5 text-accent" />
          )}
          <span>{isLocating ? "Locating..." : "Use my location"}</span>
        </button>
      </div>

      <p className="text-xs text-fg-muted">
        Click or tap on the map to drop a pin. Drag the pin to adjust position.
      </p>

      {/* Geolocation inline errors */}
      {geoStatus === "denied" && (
        <div
          className="flex items-start gap-2 p-2.5 rounded-[--radius-card] bg-surface-2 border border-line text-xs text-fg-muted"
          role="status"
        >
          <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
          <span>Location permission was denied. Please pick a location on the map.</span>
        </div>
      )}

      {(geoStatus === "unavailable" || geoStatus === "timeout") && geoError && (
        <div
          className="flex items-start gap-2 p-2.5 rounded-[--radius-card] bg-surface-2 border border-line text-xs text-fg-muted"
          role="status"
        >
          <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
          <span>{geoError}. Please pick a location on the map.</span>
        </div>
      )}

      {/* Map container */}
      <div className="border border-line rounded-[--radius-card] overflow-hidden bg-surface-2">
        <LocationPicker
          value={value}
          onChange={handleMapChange}
          readOnly={disabled}
          height="clamp(20rem, 40dvh, 23.75rem)"
        />
      </div>

      {/* Live State hint or outside India error */}
      <div className="min-h-[1.5rem] flex items-center">
        {isResolving ? (
          <span className="text-xs text-fg-muted inline-flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin text-accent" />
            Resolving state...
          </span>
        ) : isOutsideIndia ? (
          <p className="text-xs text-danger font-semibold flex items-center gap-1.5" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 text-danger" />
            This location is outside India. Pick a location within India.
          </p>
        ) : resolvedState ? (
          <p className="text-xs text-fg font-medium flex items-center gap-1">
            <span className="text-accent">📍</span>
            <span>{resolvedState.name}</span>
            <span className="text-fg-muted font-normal">
              ({value?.lat.toFixed(4)}, {value?.lon.toFixed(4)})
            </span>
          </p>
        ) : !value ? (
          <p className="text-xs text-fg-subtle">No location selected yet.</p>
        ) : null}
      </div>

      {error && (
        <p className="text-xs text-danger font-medium" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
