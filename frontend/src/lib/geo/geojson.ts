import { geoArea, type ExtendedFeature, type ExtendedFeatureCollection } from "d3-geo";
import { isValidStateCode } from "./states";

export interface StateFeature extends ExtendedFeature {
  type: "Feature";
  properties: { code: string; name: string };
}

export interface StateFeatureCollection extends ExtendedFeatureCollection {
  type: "FeatureCollection";
  features: StateFeature[];
}

let cachedPromise: Promise<StateFeatureCollection> | null = null;
let cachedData: StateFeatureCollection | null = null;

/**
 * Loads and caches india-states.simplified.geojson at module scope.
 * Defensively ensures RFC 7946 winding order and validates state codes in development.
 */
export function loadIndiaGeoJSON(): Promise<StateFeatureCollection> {
  if (cachedData) {
    return Promise.resolve(cachedData);
  }
  if (cachedPromise) {
    return cachedPromise;
  }

  cachedPromise = fetch("/geo/india-states.simplified.geojson")
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Failed to load India GeoJSON: ${res.statusText}`);
      }
      return res.json();
    })
    .then((data: StateFeatureCollection) => {
      // Validate feature codes in development
      if (process.env.NODE_ENV !== "production") {
        data.features.forEach((f) => {
          if (!isValidStateCode(f.properties?.code)) {
            console.error(`[IndiaMap] Unknown GeoJSON feature code: "${f.properties?.code}"`);
          }
        });
      }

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

      cachedData = data;
      return data;
    })
    .catch((err) => {
      cachedPromise = null;
      throw err;
    });

  return cachedPromise;
}

/**
 * Clears the in-memory cache (primarily for tests).
 */
export function clearGeoJSONCache(): void {
  cachedPromise = null;
  cachedData = null;
}

