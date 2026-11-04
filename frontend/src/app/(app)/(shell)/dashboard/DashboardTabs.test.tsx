import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import DashboardPage from "./page";
import * as postsApi from "@/lib/api/posts";
import * as filtersHook from "@/lib/hooks/useFeedFilters";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let queryClient: QueryClient;
const mockSetFilters = vi.fn();
const mockUpdateFilter = vi.fn();
const mockRemoveFilter = vi.fn();
const mockClearAllFilters = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/hooks/useGeolocation", () => ({
  useGeolocation: () => ({
    error: null,
    loading: false,
    requestLocation: vi.fn(),
  }),
}));

describe("Dashboard Tabs (P7-06)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    vi.spyOn(postsApi, "getPosts").mockResolvedValue({
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
    });
  });

  it("renders only Latest and Top tabs when search query q is absent", () => {
    vi.spyOn(filtersHook, "useFeedFilters").mockReturnValue({
      filters: { sort: "latest" },
      setFilters: mockSetFilters,
      updateFilter: mockUpdateFilter,
      removeFilter: mockRemoveFilter,
      clearAllFilters: mockClearAllFilters,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <DashboardPage />
      </QueryClientProvider>
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Latest", "Top"]);
    expect(screen.queryByRole("tab", { name: "Relevance" })).toBeNull();
  });

  it("renders Relevance tab first when query q is present", () => {
    vi.spyOn(filtersHook, "useFeedFilters").mockReturnValue({
      filters: { q: "potholes", sort: "relevance" },
      setFilters: mockSetFilters,
      updateFilter: mockUpdateFilter,
      removeFilter: mockRemoveFilter,
      clearAllFilters: mockClearAllFilters,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <DashboardPage />
      </QueryClientProvider>
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Relevance", "Latest", "Top"]);
  });

  it("switching tabs updates sort in URL with exactly one updateFilter call", () => {
    vi.spyOn(filtersHook, "useFeedFilters").mockReturnValue({
      filters: { sort: "latest" },
      setFilters: mockSetFilters,
      updateFilter: mockUpdateFilter,
      removeFilter: mockRemoveFilter,
      clearAllFilters: mockClearAllFilters,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <DashboardPage />
      </QueryClientProvider>
    );

    const topTab = screen.getByRole("tab", { name: "Top" });
    fireEvent.click(topTab);

    expect(mockUpdateFilter).toHaveBeenCalledTimes(1);
    expect(mockUpdateFilter).toHaveBeenCalledWith("sort", "top");
  });
});
