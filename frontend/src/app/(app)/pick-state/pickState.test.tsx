import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PickStatePage from "./page";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

// Mock hooks
vi.mock("@/lib/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({
    data: { userName: "test_user" },
    isLoading: false,
  }),
}));

vi.mock("@/lib/hooks/useStatesSummary", () => ({
  useStatesSummary: () => ({
    countsByCode: {},
    isError: false,
    refetch: vi.fn(),
  }),
}));

// Mock IndiaMap to simplify test rendering
vi.mock("@/components/map/IndiaMap", () => ({
  IndiaMap: () => <div data-testid="mock-india-map">India Map</div>,
}));

describe("PickStatePage (P4X-07)", () => {
  it("renders the visually hidden skip link to state list", () => {
    render(<PickStatePage />);

    const skipLink = screen.getByRole("link", {
      name: "Skip map, jump to state list",
    });
    expect(skipLink).toBeDefined();
    expect(skipLink.getAttribute("href")).toBe("#state-list");
    expect(skipLink.className).toContain("sr-only");
    expect(skipLink.className).toContain("focus:not-sr-only");
  });

  it("ensures target #state-list container exists in the document", () => {
    const { container } = render(<PickStatePage />);

    const target = container.querySelector("#state-list");
    expect(target).not.toBeNull();
    expect(target?.getAttribute("tabindex")).toBe("-1");
  });
});

