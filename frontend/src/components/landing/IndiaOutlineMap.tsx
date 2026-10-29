"use client";

import React, { useEffect, useState } from "react";
import {
  geoMercator,
  geoPath,
  geoArea,
  type ExtendedFeature,
  type ExtendedFeatureCollection,
} from "d3-geo";

interface StateFeature extends ExtendedFeature {
  type: "Feature";
  properties: { code: string; name: string };
}

interface StateFeatureCollection extends ExtendedFeatureCollection {
  type: "FeatureCollection";
  features: StateFeature[];
}

// 5 decorative coordinates across India: [lat, lon]
const DECORATIVE_DOTS: [number, number][] = [
  [28.6139, 77.209], // Delhi
  [19.076, 72.8777], // Mumbai
  [12.9716, 77.5946], // Bengaluru
  [22.5726, 88.3639], // Kolkata
  [30.7333, 76.7794], // Chandigarh
];

export default function IndiaOutlineMap() {
  const [geoData, setGeoData] = useState<StateFeatureCollection | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    fetch("/geo/india-states.simplified.geojson")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load map data");
        return res.json();
      })
      .then((data: StateFeatureCollection) => {
        // Defensively ensure RFC 7946 winding order (exterior ring counter-clockwise on sphere)
        data.features.forEach((feature) => {
          if (feature.geometry && geoArea(feature) > 2 * Math.PI) {
            const geom = feature.geometry;
            if (geom.type === "Polygon") {
              geom.coordinates.forEach((ring) => ring.reverse());
            } else if (geom.type === "MultiPolygon") {
              geom.coordinates.forEach((poly) => {
                poly.forEach((ring) => ring.reverse());
              });
            }
          }
        });
        setGeoData(data);
      })
      .catch(() => setHasError(true));
  }, []);

  if (hasError || !geoData) {
    return (
      <div
        aria-hidden="true"
        className="w-full h-full min-h-[350px] flex items-center justify-center relative overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,122,26,0.15)_0%,transparent_70%)]" />
      </div>
    );
  }

  const width = 500;
  const height = 580;

  const projection = geoMercator().fitSize([width, height], geoData);
  const pathGenerator = geoPath().projection(projection);

  return (
    <div
      aria-hidden="true"
      className="relative w-full h-full min-h-[360px] flex items-center justify-center"
    >
      {/* Soft background ambient glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,122,26,0.12)_0%,transparent_65%)] pointer-events-none" />

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[480px] h-auto drop-shadow-md select-none pointer-events-none opacity-90 transition-opacity duration-300"
      >
        {/* State outlines */}
        <g>
          {geoData.features.map((feature, idx) => {
            const d = pathGenerator(feature);
            if (!d) return null;
            return (
              <path
                key={feature.properties.code || idx}
                d={d}
                fill="#181C22"
                stroke="#333B46"
                strokeWidth="0.8"
                className="fill-surface-2 stroke-line-strong hover:fill-surface-3 transition-colors"
              />
            );
          })}
        </g>

        {/* 5 softly pulsing accent dots */}
        <g>
          {DECORATIVE_DOTS.map(([lat, lon], idx) => {
            const coords = projection([lon, lat]);
            if (!coords) return null;
            const [x, y] = coords;

            return (
              <g key={idx}>
                {/* Ping wave */}
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill="#FF7A1A"
                  className="fill-accent/40 animate-ping opacity-75"
                  style={{ animationDuration: `${2.5 + idx * 0.4}s` }}
                />
                {/* Outer halo */}
                <circle
                  cx={x}
                  cy={y}
                  r="5"
                  fill="#FF7A1A"
                  className="fill-accent/30"
                />
                {/* Centre dot */}
                <circle
                  cx={x}
                  cy={y}
                  r="3"
                  fill="#FF7A1A"
                  stroke="#0B0D10"
                  strokeWidth="1.5"
                  className="fill-accent stroke-canvas"
                />
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
