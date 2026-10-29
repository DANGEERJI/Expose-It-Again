import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { StateList } from "./StateList";
import { INDIAN_STATES } from "@/lib/geo/states";

describe("StateList component", () => {
  it("renders all 36 Indian states by default on desktop", () => {
    render(<StateList onSelect={vi.fn()} />);

    // Each option represents a state
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(36);

    INDIAN_STATES.forEach((state) => {
      expect(screen.getByText(state.name)).toBeDefined();
    });
  });

  it("filters states based on search query (case-insensitive)", () => {
    render(<StateList onSelect={vi.fn()} />);
    const searchInput = screen.getByLabelText("Search states");

    fireEvent.change(searchInput, { target: { value: "pun" } });

    expect(screen.getByText("Punjab")).toBeDefined();
    expect(screen.queryByText("Maharashtra")).toBeNull();
    expect(screen.queryByText("Kerala")).toBeNull();
  });

  it("displays 'No states match' when search yields zero results", () => {
    render(<StateList onSelect={vi.fn()} />);
    const searchInput = screen.getByLabelText("Search states");

    fireEvent.change(searchInput, { target: { value: "nonexistentstate" } });

    expect(
      screen.getByText(/No states match.*nonexistentstate/i)
    ).toBeDefined();
  });

  it("calls onSelect with state code when a state is clicked", () => {
    const handleSelect = vi.fn();
    render(<StateList onSelect={handleSelect} />);

    const punjabOption = screen.getByRole("option", { name: /Punjab/i });
    fireEvent.click(punjabOption);

    expect(handleSelect).toHaveBeenCalledWith("IN-PB");
  });

  it("displays issue counts when provided", () => {
    const counts = { "IN-PB": 12, "IN-DL": 1 };
    render(<StateList counts={counts} onSelect={vi.fn()} />);

    expect(
      screen.getByRole("option", { name: "Punjab, 12 issues" })
    ).toBeDefined();
    expect(
      screen.getByRole("option", { name: "Delhi, 1 issue" })
    ).toBeDefined();
  });
});
