import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { createMarkerPinIcon } from "./LeafletBase";
import { LocationPickerSkeleton, LocationPicker } from "./LocationPicker";

describe("LocationPickerSkeleton", () => {
  it("renders loading skeleton with proper aria-label and text", () => {
    render(<LocationPickerSkeleton height={360} />);
    expect(screen.getByLabelText("Loading interactive map")).toBeDefined();
    expect(screen.getByText("Loading map...")).toBeDefined();
  });
});

describe("createMarkerPinIcon", () => {
  it("creates default marker pin icon with muted color", () => {
    const icon = createMarkerPinIcon();
    expect(icon.options.className).toContain("exposeit-result-marker-container");
    expect(icon.options.className).not.toContain("is-highlighted");
    expect(icon.options.html).toContain("#94a3b8");
  });

  it("creates highlighted marker pin icon with accent color and is-highlighted class", () => {
    const icon = createMarkerPinIcon("#94a3b8", true);
    expect(icon.options.className).toContain("is-highlighted");
    expect(icon.options.html).toContain("#ff7a1a");
  });
});

describe("LocationPicker dynamic component", () => {
  it("renders without crashing", () => {
    const { container } = render(<LocationPicker value={{ lat: 28.6139, lon: 77.209 }} />);
    expect(container).toBeDefined();
  });
});
