"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { LocationPicker, type MapMarkerItem } from "@/components/map/leaflet";
import { useGeolocation } from "@/lib/hooks/useGeolocation";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import api from "@/lib/axios";
import type { PagedResponse, PostResponse } from "@/lib/types";
import { Navigation, MapPin, ExternalLink, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ExploreNearViewProps {
  initialLat?: number;
  initialLon?: number;
  initialRadius?: number;
}

export function ExploreNearView({
  initialLat,
  initialLon,
  initialRadius = 10,
}: ExploreNearViewProps) {
  const router = useRouter();

  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(
    initialLat !== undefined && initialLon !== undefined
      ? { lat: initialLat, lon: initialLon }
      : null
  );
  const [radiusKm, setRadiusKm] = useState<number>(initialRadius);
  const [highlightedMarkerId, setHighlightedMarkerId] = useState<string | null>(null);

  const {
    requestLocation,
    loading: isLocating,
    error: geoError,
    status: geoStatus,
  } = useGeolocation();

  // Fetch posts near place only when a pin is placed
  const { data, isLoading, isError } = useQuery({
    queryKey: ["posts", "near", pin?.lat, pin?.lon, radiusKm],
    queryFn: async () => {
      if (!pin) return null;
      const res = await api.get<PagedResponse<PostResponse>>("/posts", {
        params: {
          lat: pin.lat,
          lon: pin.lon,
          radiusKm,
          sort: "latest",
          size: 20,
        },
      });
      return res.data;
    },
    enabled: !!pin,
  });

  const posts = useMemo(() => data?.content || [], [data?.content]);

  const markers: MapMarkerItem[] = useMemo(() => {
    return posts.map((p) => ({
      id: p.id,
      lat: p.latitude,
      lon: p.longitude,
      title: p.title,
    }));
  }, [posts]);

  const handleUseMyLocation = () => {
    if (isLocating) return;
    requestLocation((coords) => {
      setPin(coords);
    });
  };

  const handleOpenInHome = () => {
    if (!pin) return;
    router.push(`/dashboard?lat=${pin.lat}&lon=${pin.lon}&r=${radiusKm}`);
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Top Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-[--radius-card] bg-surface-2 border border-line">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleUseMyLocation}
            disabled={isLocating}
            className="gap-2"
          >
            {isLocating ? (
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
            ) : (
              <Navigation className="w-4 h-4 text-accent" />
            )}
            <span>{isLocating ? "Locating..." : "Use my location"}</span>
          </Button>

          {/* Radius Slider */}
          <div className="flex items-center gap-2.5 bg-surface px-3 py-1.5 rounded-[--radius-control] border border-line">
            <label htmlFor="radius-slider" className="text-xs font-medium text-fg whitespace-nowrap">
              Radius: <span className="text-accent font-semibold">{radiusKm} km</span>
            </label>
            <input
              id="radius-slider"
              type="range"
              min="1"
              max="100"
              step="1"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-24 sm:w-32 accent-accent cursor-pointer"
            />
          </div>
        </div>

        {/* Open in Home CTA */}
        {pin && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleOpenInHome}
            className="gap-1.5 self-start md:self-auto"
          >
            <span>Open in Home with these filters</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>

      {/* Geolocation inline feedback */}
      {geoStatus === "denied" && (
        <div
          className="flex items-center gap-2 p-3 rounded-[--radius-card] bg-warning/10 border border-warning/30 text-warning text-xs"
          role="status"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Location permission was denied. Tap anywhere on the map to drop a pin manually.</span>
        </div>
      )}

      {(geoStatus === "unavailable" || geoStatus === "timeout") && geoError && (
        <div
          className="flex items-center gap-2 p-3 rounded-[--radius-card] bg-warning/10 border border-warning/30 text-warning text-xs"
          role="status"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{geoError}. Tap anywhere on the map to drop a pin manually.</span>
        </div>
      )}

      {/* Main Grid: Desktop sticky map left, results right. Mobile: map top, results below */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Map Column */}
        <div className="lg:col-span-7 xl:col-span-7 lg:sticky lg:top-[5.5rem] z-10">
          <div className="border border-line rounded-[--radius-card] overflow-hidden bg-surface-2 shadow-sm">
            <LocationPicker
              value={pin}
              onChange={setPin}
              radiusKm={radiusKm}
              markers={markers}
              highlightedMarkerId={highlightedMarkerId}
              onMarkerClick={(m) => setHighlightedMarkerId(m.id)}
              height="clamp(18rem, 45dvh, 36rem)"
            />
          </div>
          {pin && (
            <p className="text-xs text-fg-muted mt-2 px-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-accent" />
              <span>
                Pin at {pin.lat.toFixed(4)}, {pin.lon.toFixed(4)} with {radiusKm} km radius circle
              </span>
            </p>
          )}
        </div>

        {/* Results Column */}
        <div className="lg:col-span-5 xl:col-span-5 flex flex-col gap-4">
          {!pin ? (
            <div className="p-8 text-center text-fg-muted border border-dashed border-line rounded-[--radius-card] bg-surface/50 flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center text-accent">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-fg">Discover Nearby Issues</h3>
                <p className="text-xs text-fg-subtle mt-1">
                  Drop a pin or use your location to see nearby issues.
                </p>
              </div>
            </div>
          ) : isLoading ? (
            <div className="flex flex-col gap-3 py-6 items-center justify-center text-fg-muted">
              <Loader2 className="w-6 h-6 animate-spin text-accent" />
              <span className="text-xs">Finding issues in this area...</span>
            </div>
          ) : isError ? (
            <div className="p-4 rounded-[--radius-card] bg-danger/10 border border-danger/30 text-danger text-sm">
              Failed to load nearby issues. Please try adjusting your pin or radius.
            </div>
          ) : posts.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No issues found"
              description={`No civic issues reported within ${radiusKm} km of this location. Try expanding the radius.`}
            />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-fg">
                  Nearby Issues ({data?.totalElements || posts.length})
                </h2>
                <span className="text-xs text-fg-muted">Within {radiusKm} km</span>
              </div>

              <div className="flex flex-col border border-line rounded-[--radius-card] overflow-hidden bg-surface">
                {posts.map((post) => (
                  <div
                    key={post.id}
                    onMouseEnter={() => setHighlightedMarkerId(post.id)}
                    onMouseLeave={() => setHighlightedMarkerId(null)}
                  >
                    <PostCard
                      post={post}
                      variant="compact"
                      isHighlighted={highlightedMarkerId === post.id}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
