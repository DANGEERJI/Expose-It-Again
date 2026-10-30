import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import {
  DEFAULT_TILE_URL,
  DEFAULT_TILE_ATTRIBUTION,
  DEFAULT_TILE_CLASSNAME,
  INDIA_BOUNDS,
  INDIA_CENTER,
  createAccentPinIcon,
} from "./LeafletBase";
import { LocationMiniMapSkeleton } from "./LocationMiniMap";

describe("LeafletBase", () => {
  it("uses keyless OpenStreetMap tiles as default without requiring an API key", () => {
    expect(DEFAULT_TILE_URL).toContain("tile.openstreetmap.org");
    expect(DEFAULT_TILE_CLASSNAME).toBe("exposeit-dark-tiles");
  });

  it("includes OpenStreetMap in tile attribution", () => {
    expect(DEFAULT_TILE_ATTRIBUTION).toContain("OpenStreetMap");
  });

  it("defines India bounds properly", () => {
    expect(INDIA_BOUNDS).toEqual([
      [5, 66],
      [38.5, 99],
    ]);
    expect(INDIA_CENTER).toEqual([22.5, 79]);
  });

  it("creates an accent pin icon with SVG and anchor", () => {
    const icon = createAccentPinIcon();
    expect(icon.options.className).toBe("exposeit-map-pin-container");
    expect(icon.options.html).toContain("#ff7a1a");
    expect(icon.options.iconSize).toEqual([28, 36]);
    expect(icon.options.iconAnchor).toEqual([14, 36]);
  });

  it("supports custom color in createAccentPinIcon", () => {
    const icon = createAccentPinIcon("#123456");
    expect(icon.options.html).toContain("#123456");
  });
});

describe("LocationMiniMapSkeleton", () => {
  it("renders loading map skeleton with proper accessibility label", () => {
    render(<LocationMiniMapSkeleton height={200} />);
    expect(screen.getByLabelText("Loading map")).toBeDefined();
    expect(screen.getByText("Loading map...")).toBeDefined();
  });
});
