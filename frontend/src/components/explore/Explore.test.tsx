import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ExploreNearView } from "./ExploreNearView";
import { ExploreStateView } from "./ExploreStateView";
import api from "@/lib/axios";
import type { AxiosResponse } from "axios";
import type { MapMarkerItem } from "@/components/map/leaflet";

// Mock next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  useSearchParams: () => new URLSearchParams(),
}));

// Mock next/dynamic to render synchronously in tests
vi.mock("next/dynamic", () => ({
  default: () => {
    return function DynamicMock(props: {
      onSelect?: (code: string) => void;
      selectedCode?: string | null;
    }) {
      if (props.onSelect) {
        return (
          <div data-testid="mock-india-map">
            <button
              type="button"
              onClick={() => props.onSelect?.("IN-PB")}
              data-testid="select-punjab-map"
            >
              Select Punjab
            </button>
            <span>Selected: {props.selectedCode || "none"}</span>
          </div>
        );
      }
      return <div data-testid="dynamic-component" />;
    };
  },
}));

// Mock leaflet LocationPicker
vi.mock("@/components/map/leaflet", () => ({
  LocationPicker: ({
    value,
    onChange,
    radiusKm,
    markers,
  }: {
    value?: { lat: number; lon: number } | null;
    onChange?: (c: { lat: number; lon: number }) => void;
    radiusKm?: number;
    markers?: MapMarkerItem[];
  }) => (
    <div data-testid="mock-location-picker">
      <button
        type="button"
        onClick={() => onChange?.({ lat: 30.7333, lon: 76.7794 })}
        data-testid="drop-pin-btn"
      >
        Drop Pin
      </button>
      <span data-testid="pin-coords">
        {value ? `${value.lat},${value.lon}` : "none"}
      </span>
      <span data-testid="radius-val">{radiusKm}</span>
      <span data-testid="markers-count">{markers?.length ?? 0}</span>
    </div>
  ),
  createAccentPinIcon: vi.fn(),
  createMarkerPinIcon: vi.fn(),
}));

// Mock IndiaMap
vi.mock("@/components/map/IndiaMap", () => ({
  IndiaMap: ({
    selectedCode,
    onSelect,
  }: {
    selectedCode?: string | null;
    onSelect?: (code: string) => void;
  }) => (
    <div data-testid="mock-india-map">
      <button
        type="button"
        onClick={() => onSelect?.("IN-PB")}
        data-testid="select-punjab-map"
      >
        Select Punjab
      </button>
      <span>Selected: {selectedCode || "none"}</span>
    </div>
  ),
}));

// Mock useStatesSummary
vi.mock("@/lib/hooks/useStatesSummary", () => ({
  useStatesSummary: () => ({
    countsByCode: { "IN-PB": 15, "IN-DL": 25 },
    isLoading: false,
    isError: false,
  }),
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("ExploreNearView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows initial prompt before pin is placed", () => {
    renderWithClient(<ExploreNearView />);
    expect(screen.getByText(/Drop a pin or use your location to see nearby issues/i)).toBeDefined();
    expect(screen.queryByText(/Open in Home with these filters/i)).toBeNull();
  });

  it("allows adjusting radius slider", async () => {
    renderWithClient(<ExploreNearView initialRadius={15} />);
    const slider = screen.getByLabelText(/Radius:/i) as HTMLInputElement;
    expect(slider.value).toBe("15");

    fireEvent.change(slider, { target: { value: "30" } });
    expect(screen.getByText("30 km")).toBeDefined();
  });

  it("fetches nearby issues and enables Open in Home when pin is placed", async () => {
    const user = userEvent.setup();
    const mockPosts = {
      data: {
        content: [
          {
            id: "post-near-1",
            title: "Road repair needed on highway",
            description: "Deep pothole near toll booth",
            state: "IN-PB",
            stateName: "Punjab",
            categories: ["INFRASTRUCTURE"],
            latitude: 30.7333,
            longitude: 76.7794,
            authorName: "seed_user_01",
            createdAt: new Date().toISOString(),
            likes: 5,
            commentCount: 2,
          },
        ],
        totalElements: 1,
        last: true,
      },
    };
    vi.spyOn(api, "get").mockResolvedValueOnce(mockPosts as unknown as AxiosResponse);

    renderWithClient(<ExploreNearView />);

    // Drop pin
    const dropBtn = screen.getByTestId("drop-pin-btn");
    await user.click(dropBtn);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith("/posts", expect.objectContaining({
        params: expect.objectContaining({
          lat: 30.7333,
          lon: 76.7794,
          radiusKm: 10,
        }),
      }));
    });

    // Check Open in Home button appears
    const openHomeBtn = await screen.findByText(/Open in Home with these filters/i);
    await user.click(openHomeBtn);

    expect(mockPush).toHaveBeenCalledWith("/dashboard?lat=30.7333&lon=76.7794&r=10");
  });
});

describe("ExploreStateView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders IndiaMap and StateList, opens StatePanel when state selected", async () => {
    const user = userEvent.setup();
    renderWithClient(<ExploreStateView />);

    expect(screen.getByTestId("mock-india-map")).toBeDefined();

    // Click Punjab on map
    const selectPunjabBtn = screen.getByTestId("select-punjab-map");
    await user.click(selectPunjabBtn);

    // StatePanel should appear
    await waitFor(() => {
      expect(screen.getByRole("region", { name: /Selected state: Punjab/i })).toBeDefined();
    });

    // Click "Show issues in Punjab"
    const seeIssuesBtn = screen.getByRole("button", { name: /Show issues/i });
    await user.click(seeIssuesBtn);

    expect(mockPush).toHaveBeenCalledWith("/dashboard?state=IN-PB");
  });
});
