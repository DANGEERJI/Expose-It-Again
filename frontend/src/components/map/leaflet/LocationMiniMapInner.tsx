"use client";

import React, { useMemo } from "react";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  DEFAULT_TILE_URL,
  DEFAULT_TILE_ATTRIBUTION,
  DEFAULT_TILE_CLASSNAME,
  INDIA_BOUNDS,
  createAccentPinIcon,
} from "./LeafletBase";
import { cn } from "@/lib/cn";

export interface LocationMiniMapInnerProps {
  lat: number;
  lon: number;
  className?: string;
  height?: number | string;
  zoom?: number;
}

export default function LocationMiniMapInner({
  lat,
  lon,
  className,
  height = 200,
  zoom = 14,
}: LocationMiniMapInnerProps) {
  const pinIcon = useMemo(() => createAccentPinIcon(), []);

  return (
    <div
      className={cn("w-full overflow-hidden relative select-none", className)}
      style={{ height }}
    >
      <MapContainer
        center={[lat, lon]}
        zoom={zoom}
        minZoom={4}
        maxBounds={INDIA_BOUNDS}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        boxZoom={false}
        keyboard={false}
        zoomControl={true}
        attributionControl={true}
        style={{ height: "100%", width: "100%", zIndex: 0 }}
      >
        <TileLayer
          url={DEFAULT_TILE_URL}
          attribution={DEFAULT_TILE_ATTRIBUTION}
          className={DEFAULT_TILE_CLASSNAME}
          maxZoom={18}
        />
        <Marker position={[lat, lon]} icon={pinIcon} interactive={false} />
      </MapContainer>
    </div>
  );
}
