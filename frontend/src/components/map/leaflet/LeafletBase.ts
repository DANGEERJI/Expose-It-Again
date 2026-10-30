import L from "leaflet";

export const DEFAULT_TILE_URL =
  process.env.NEXT_PUBLIC_TILE_URL ||
  "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";

export const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>';

export const INDIA_BOUNDS: L.LatLngBoundsLiteral = [
  [5, 66],
  [38.5, 99],
];

export const INDIA_CENTER: [number, number] = [22.5, 79];

/**
 * Creates an L.divIcon with an inline SVG map pin using the ExposeIt accent color.
 * No external image assets or unpkg dependencies required.
 */
export function createAccentPinIcon(color = "#ff7a1a"): L.DivIcon {
  return L.divIcon({
    className: "exposeit-map-pin-container",
    html: `
      <div style="transform: translate(-50%, -100%); display: flex; align-items: center; justify-content: center; width: 28px; height: 36px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));">
        <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 22 14 22s14-11.5 14-22c0-7.732-6.268-14-14-14z" fill="${color}" />
          <circle cx="14" cy="14" r="5" fill="#0b0d10" />
        </svg>
      </div>
    `,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
  });
}

/**
 * Creates an L.divIcon for map result markers with optional highlight state.
 */
export function createMarkerPinIcon(
  color = "#94a3b8",
  isHighlighted = false
): L.DivIcon {
  const scale = isHighlighted ? 1.25 : 0.85;
  const pinColor = isHighlighted ? "#ff7a1a" : color;
  const zIndex = isHighlighted ? 999 : 100;
  return L.divIcon({
    className: `exposeit-result-marker-container ${isHighlighted ? "is-highlighted" : ""}`,
    html: `
      <div style="transform: translate(-50%, -100%) scale(${scale}); transform-origin: bottom center; display: flex; align-items: center; justify-content: center; width: 24px; height: 32px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.6)); z-index: ${zIndex}; cursor: pointer; transition: transform 0.15s ease;">
        <svg width="24" height="32" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 22 14 22s14-11.5 14-22c0-7.732-6.268-14-14-14z" fill="${pinColor}" />
          <circle cx="14" cy="14" r="5" fill="#0b0d10" />
        </svg>
      </div>
    `,
    iconSize: [24, 32],
    iconAnchor: [12, 32],
  });
}
