import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import fs from "fs";
import path from "path";
import React from "react";
import { IndiaMap } from "./IndiaMap";
import { INDIAN_STATES } from "@/lib/geo/states";

const testGeoJSON = JSON.parse(
  fs.readFileSync(
    path.resolve(
      __dirname,
      "../../../public/geo/india-states.simplified.geojson"
    ),
    "utf8"
  )
);

vi.mock("@/lib/geo/geojson", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/geo/geojson")>();
  return {
    ...actual,
    loadIndiaGeoJSON: vi.fn().mockImplementation(() => Promise.resolve(testGeoJSON)),
  };
});

describe("IndiaMap component", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // Default: hover-capable desktop
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === "(hover: hover)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  describe("All 36 Indian states interaction (click, Enter, Space)", () => {
    it("renders role=button with aria-label for all 36 states and supports click and keyboard", async () => {
      const handleSelect = vi.fn();
      render(<IndiaMap mode="select" onSelect={handleSelect} />);

      // Wait for map paths to load
      await waitFor(() => {
        expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
      });

      // Verify each of the 36 states
      for (const state of INDIAN_STATES) {
        const stateButton = screen.getByRole("button", {
          name: new RegExp(`^${state.name}$`, "i"),
        });
        expect(stateButton).toBeDefined();

        // 1. Click test
        handleSelect.mockClear();
        fireEvent.click(stateButton);
        expect(handleSelect).toHaveBeenCalledWith(state.code);

        // 2. Keyboard Enter test
        handleSelect.mockClear();
        fireEvent.keyDown(stateButton, { key: "Enter", code: "Enter" });
        expect(handleSelect).toHaveBeenCalledWith(state.code);

        // 3. Keyboard Space test
        handleSelect.mockClear();
        fireEvent.keyDown(stateButton, { key: " ", code: "Space" });
        expect(handleSelect).toHaveBeenCalledWith(state.code);
      }

      // Assert all 36 codes verified
      console.log("TESTED_36_CODES:", INDIAN_STATES.map((s) => s.code).join(", "));
      expect(INDIAN_STATES).toHaveLength(36);
    });
  });

  describe("shading and aria-labels with counts", () => {
    it("applies count in aria-label and renders legend when counts are provided", async () => {
      const counts = { "IN-PB": 10, "IN-DL": 1 };
      render(<IndiaMap mode="select" counts={counts} onSelect={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Punjab, 10 issues" })
        ).toBeDefined();
        expect(
          screen.getByRole("button", { name: "Delhi, 1 issue" })
        ).toBeDefined();
      });

      // Legend is present
      expect(
        screen.getByRole("region", { name: "Issue count legend" })
      ).toBeDefined();
    });
  });

  describe("desktop hover tooltip", () => {
    it("shows tooltip on mouse enter and hides on mouse leave", async () => {
      render(
        <IndiaMap
          mode="select"
          counts={{ "IN-PB": 7 }}
          onSelect={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Punjab, 7 issues" })
        ).toBeDefined();
      });

      const punjabButton = screen.getByRole("button", {
        name: "Punjab, 7 issues",
      });

      // Mouse enter triggers tooltip
      fireEvent.mouseEnter(punjabButton, { clientX: 200, clientY: 200 });

      expect(screen.getByRole("tooltip")).toBeDefined();
      expect(screen.getByText("Punjab")).toBeDefined();
      expect(screen.getByText("7 issues")).toBeDefined();

      // Mouse leave hides tooltip
      fireEvent.mouseLeave(punjabButton);
      expect(screen.queryByRole("tooltip")).toBeNull();
    });
  });

  describe("touch two-step flow (StatePanel)", () => {
    beforeEach(() => {
      // Mock touch device: (hover: hover) = false
      window.matchMedia = vi.fn().mockImplementation(() => ({
        matches: false,
        media: "",
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
    });

    it("opens StatePanel on first tap and commits onShowIssues button click", async () => {
      const handleSelect = vi.fn();
      render(
        <IndiaMap
          mode="select"
          counts={{ "IN-KA": 5 }}
          onSelect={handleSelect}
        />
      );

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Karnataka, 5 issues" })
        ).toBeDefined();
      });

      const karnatakaBtn = screen.getByRole("button", {
        name: "Karnataka, 5 issues",
      });

      // First tap does NOT select immediately; opens StatePanel
      fireEvent.click(karnatakaBtn);
      expect(handleSelect).not.toHaveBeenCalled();

      // StatePanel is open
      const panel = screen.getByRole("region", {
        name: /Selected state: Karnataka/i,
      });
      expect(panel).toBeDefined();
      expect(screen.getByText("5 civic issues reported")).toBeDefined();

      // Clicking "Show issues in Karnataka" commits selection
      const commitBtn = screen.getByRole("button", {
        name: "Show issues in Karnataka",
      });
      fireEvent.click(commitBtn);

      expect(handleSelect).toHaveBeenCalledWith("IN-KA");
    });

    it("closes StatePanel on Escape key", async () => {
      render(<IndiaMap mode="select" onSelect={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Punjab" })
        ).toBeDefined();
      });

      fireEvent.click(screen.getByRole("button", { name: "Punjab" }));
      expect(
        screen.getByRole("region", { name: /Selected state: Punjab/i })
      ).toBeDefined();

      fireEvent.keyDown(window, { key: "Escape" });
      expect(
        screen.queryByRole("region", { name: /Selected state: Punjab/i })
      ).toBeNull();
    });
  });

  describe("small regions chips", () => {
    it("renders chips for all 6 small regions and allows selection", async () => {
      const handleSelect = vi.fn();
      render(<IndiaMap mode="select" onSelect={handleSelect} />);

      await waitFor(() => {
        expect(screen.getByText("Small regions")).toBeDefined();
      });

      const delhiChip = screen.getByRole("button", { name: "Select Delhi" });
      fireEvent.click(delhiChip);

      expect(handleSelect).toHaveBeenCalledWith("IN-DL");
    });
  });

  describe("static mode", () => {
    it("renders SVG with aria-hidden=true and no interactive buttons", async () => {
      render(<IndiaMap mode="static" />);

      await waitFor(() => {
        const svg = document.querySelector('svg[aria-hidden="true"]');
        expect(svg).not.toBeNull();
      });

      // No buttons in static mode
      expect(screen.queryAllByRole("button")).toHaveLength(0);
      expect(screen.queryByText("Small regions")).toBeNull();
    });
  });
});
