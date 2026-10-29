import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useFeedFilters } from "./useFeedFilters";

const mockPush = vi.fn();
const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  useSearchParams: () => mockSearchParams,
}));

describe("useFeedFilters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
  });

  it("parses initial searchParams correctly", () => {
    mockSearchParams = new URLSearchParams("state=IN-MH&sort=top");
    const { result } = renderHook(() => useFeedFilters());

    expect(result.current.filters.state).toBe("IN-MH");
    expect(result.current.filters.sort).toBe("top");
  });

  it("updates filter and replaces URL by default", () => {
    mockSearchParams = new URLSearchParams("state=IN-MH");
    const { result } = renderHook(() => useFeedFilters());

    act(() => {
      result.current.updateFilter("sort", "top");
    });

    expect(mockReplace).toHaveBeenCalledWith("/dashboard?state=IN-MH&sort=top");
  });

  it("removes filter when key is removed", () => {
    mockSearchParams = new URLSearchParams("state=IN-MH&sort=top");
    const { result } = renderHook(() => useFeedFilters());

    act(() => {
      result.current.removeFilter("state");
    });

    expect(mockReplace).toHaveBeenCalledWith("/dashboard?sort=top");
  });

  it("removes lat, lon and r when lat is removed", () => {
    mockSearchParams = new URLSearchParams("lat=12.97&lon=77.59&r=25&sort=latest");
    const { result } = renderHook(() => useFeedFilters());

    act(() => {
      result.current.removeFilter("lat");
    });

    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("clears all filters and resets to default latest sort", () => {
    mockSearchParams = new URLSearchParams("state=IN-KA&cat=GARBAGE&sort=top");
    const { result } = renderHook(() => useFeedFilters());

    act(() => {
      result.current.clearAllFilters();
    });

    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });
});
