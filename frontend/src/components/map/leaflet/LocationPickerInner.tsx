"use client";

import React, { useMemo, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMapEvents,
  useMap,
  Tooltip,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  DEFAULT_TILE_URL,
  DEFAULT_TILE_ATTRIBUTION,
  DEFAULT_TILE_CLASSNAME,
  INDIA_BOUNDS,
  INDIA_CENTER,
  createAccentPinIcon,
  createMarkerPinIcon,
} from "./LeafletBase";
import { cn } from "@/lib/cn";

export interface MapMarkerItem {
  id: string;
  lat: number;
  lon: number;
  title?: string;
}

export interface LocationPickerInnerProps {
  value?: { lat: number; lon: number } | null;
  onChange?: (coords: { lat: number; lon: number }) => void;
  radiusKm?: number;
  markers?: MapMarkerItem[];
  highlightedMarkerId?: string | null;
  onMarkerClick?: (marker: MapMarkerItem) => void;
  height?: number | string;
  className?: string;
  readOnly?: boolean;
  zoom?: number;
}

function MapClickHandler({
  onChange,
  readOnly,
}: {
  onChange?: (coords: { lat: number; lon: number }) => void;
  readOnly?: boolean;
}) {
  useMapEvents({
    click(e) {
      if (!readOnly && onChange) {
        const lat = Math.round(e.latlng.lat * 10000) / 10000;
        const lon = Math.round(e.latlng.lng * 10000) / 10000;
        onChange({ lat, lon });
      }
    },
  });
  return null;
}

function MapViewController({
  center,
  zoom,
}: {
  center?: [number, number];
  zoom?: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, zoom || map.getZoom());
    }
  }, [center, zoom, map]);
  return null;
}

export default function LocationPickerInner({
  value,
  onChange,
  radiusKm,
  markers = [],
  highlightedMarkerId,
  onMarkerClick,
  height = 360,
  className,
  readOnly = false,
  zoom,
}: LocationPickerInnerProps) {
  const mainPinIcon = useMemo(() => createAccentPinIcon("#ff7a1a"), []);
  const defaultMarkerIcon = useMemo(() => createMarkerPinIcon("#94a3b8", false), []);
  const highlightedMarkerIcon = useMemo(() => createMarkerPinIcon("#ff7a1a", true), []);

  const initialCenter: [number, number] = value
    ? [value.lat, value.lon]
    : INDIA_CENTER;
  const initialZoom = value ? zoom || 12 : zoom || 4;

  return (
    <div
      className={cn("w-full overflow-hidden relative select-none", className)}
      style={{ height }}
    >
      <MapContainer
        center={initialCenter}
        zoom={initialZoom}
        minZoom={4}
        maxBounds={INDIA_BOUNDS}
        maxBoundsViscosity={1.0}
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

        <MapClickHandler onChange={onChange} readOnly={readOnly} />

        {value && (
          <MapViewController
            center={[value.lat, value.lon]}
            zoom={zoom || 13}
          />
        )}

        {/* Selected location marker */}
        {value && (
          <Marker
            position={[value.lat, value.lon]}
            icon={mainPinIcon}
            draggable={!readOnly}
            eventHandlers={{
              dragend(e) {
                if (readOnly || !onChange) return;
                const marker = e.target;
                const pos = marker.getLatLng();
                const lat = Math.round(pos.lat * 10000) / 10000;
                const lon = Math.round(pos.lng * 10000) / 10000;
                onChange({ lat, lon });
              },
            }}
          />
        )}

        {/* Radius circle */}
        {value && radiusKm !== undefined && radiusKm > 0 && (
          <Circle
            center={[value.lat, value.lon]}
            radius={radiusKm * 1000}
            pathOptions={{
              color: "#ff7a1a",
              fillColor: "#ff7a1a",
              fillOpacity: 0.08,
              weight: 2,
            }}
          />
        )}

        {/* Result markers */}
        {markers.map((m) => {
          const isHigh = m.id === highlightedMarkerId;
          return (
            <Marker
              key={m.id}
              position={[m.lat, m.lon]}
              icon={isHigh ? highlightedMarkerIcon : defaultMarkerIcon}
              zIndexOffset={isHigh ? 1000 : 0}
              eventHandlers={{
                click: () => onMarkerClick?.(m),
              }}
            >
              {m.title && (
                <Tooltip direction="top" offset={[0, -20]} opacity={0.95}>
                  <span className="text-xs font-medium text-fg">{m.title}</span>
                </Tooltip>
              )}
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
