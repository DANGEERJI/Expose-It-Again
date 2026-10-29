import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { FilterSheet } from "./FilterSheet";
import type { FeedFilters } from "@/lib/filters";

vi.mock("@/lib/hooks/useGeolocation", () => ({
  useGeolocation: () => ({
    error: null,
    loading: false,
    requestLocation: vi.fn(),
  }),
}));

vi.mock("@/components/map/StateList", () => ({
  StateList: ({ onSelect }: { onSelect: (code: string) => void }) => (
    <div data-testid="mock-state-list">
      <button onClick={() => onSelect("IN-DL")}>Select Delhi</button>
    </div>
  ),
}));

describe("FilterSheet draft re-sync", () => {
  it("re-syncs draft from filters when opened", () => {
    const onApply = vi.fn();
    const onOpenChange = vi.fn();

    const initialFilters: FeedFilters = { sort: "latest", state: "IN-MH" };
    const { rerender } = render(
      <FilterSheet
        filters={initialFilters}
        onApply={onApply}
        open={true}
        onOpenChange={onOpenChange}
      />
    );

    // Initial draft has Maharashtra
    expect(screen.getByText(/Maharashtra/i)).toBeDefined();

    // Now parent changes filters to All India (no state) and opens
    const newFilters: FeedFilters = { sort: "latest" };
    rerender(
      <FilterSheet
        filters={newFilters}
        onApply={onApply}
        open={true}
        onOpenChange={onOpenChange}
      />
    );

    // Draft should re-sync and show "All India"
    expect(screen.getByText("All India")).toBeDefined();
  });

  it("removes state when Clear is clicked and applies without state", () => {
    const onApply = vi.fn();
    const onOpenChange = vi.fn();

    const filters: FeedFilters = { sort: "latest", state: "IN-KA" };
    render(
      <FilterSheet
        filters={filters}
        onApply={onApply}
        open={true}
        onOpenChange={onOpenChange}
      />
    );

    // Clear state button
    const clearStateBtn = screen.getByRole("button", { name: /^Clear$/i });
    fireEvent.click(clearStateBtn);

    // State becomes All India
    expect(screen.getByText("All India")).toBeDefined();

    // Click "Show results"
    const applyBtn = screen.getByRole("button", { name: /Show results/i });
    fireEvent.click(applyBtn);

    expect(onApply).toHaveBeenCalled();
    const appliedFilters = onApply.mock.calls[0][0];
    expect(appliedFilters.state).toBeUndefined();
  });

  it("resets all filters when Reset is clicked", () => {
    const onApply = vi.fn();
    const onOpenChange = vi.fn();

    const filters: FeedFilters = { sort: "top", state: "IN-TN", cat: ["GARBAGE"] };
    render(
      <FilterSheet
        filters={filters}
        onApply={onApply}
        open={true}
        onOpenChange={onOpenChange}
      />
    );

    const resetBtn = screen.getByRole("button", { name: /Reset/i });
    fireEvent.click(resetBtn);

    const applyBtn = screen.getByRole("button", { name: /Show results/i });
    fireEvent.click(applyBtn);

    expect(onApply).toHaveBeenCalledWith({ sort: "latest" });
  });
});
