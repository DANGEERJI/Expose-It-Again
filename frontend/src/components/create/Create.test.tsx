import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CategoryPicker } from "./CategoryPicker";
import { LocationField } from "./LocationField";
import { PostForm } from "./PostForm";
import api from "@/lib/axios";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";

// Mock next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock leaflet LocationPicker
vi.mock("@/components/map/leaflet", () => ({
  LocationPicker: ({
    value,
    onChange,
  }: {
    value: { lat: number; lon: number } | null;
    onChange: (coords: { lat: number; lon: number }) => void;
  }) => (
    <div data-testid="mock-location-picker">
      <button
        type="button"
        onClick={() => onChange({ lat: 30.7333, lon: 76.7794 })}
        data-testid="pick-chandigarh"
      >
        Pick Chandigarh
      </button>
      <button
        type="button"
        onClick={() => onChange({ lat: 51.5074, lon: -0.1278 })}
        data-testid="pick-london"
      >
        Pick London
      </button>
      <span data-testid="coords-value">
        {value ? `${value.lat},${value.lon}` : "none"}
      </span>
    </div>
  ),
  createAccentPinIcon: vi.fn(),
  createMarkerPinIcon: vi.fn(),
}));

// Mock geojson findStateByPoint
vi.mock("@/lib/geo/geojson", () => ({
  findStateByPoint: vi.fn(async (lat: number) => {
    if (lat > 50) return null; // Outside India
    if (lat >= 30 && lat <= 32) return { code: "IN-PB", name: "Punjab" };
    return { code: "IN-DL", name: "Delhi" };
  }),
  loadIndiaGeoJSON: vi.fn(),
  clearGeoJSONCache: vi.fn(),
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("CategoryPicker", () => {
  it("renders all categories and handles selection up to 3", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    const { rerender } = render(
      <CategoryPicker selected={[]} onChange={handleChange} />
    );

    expect(screen.getByText("Roads & Infrastructure")).toBeDefined();
    expect(screen.getByText("Garbage & Sanitation")).toBeDefined();

    // Click infrastructure
    const infraBtn = screen.getByRole("button", { name: /Roads & Infrastructure/i });
    await user.click(infraBtn);
    expect(handleChange).toHaveBeenCalledWith(["INFRASTRUCTURE"]);

    // If 3 selected, clicking 4th does not call onChange
    rerender(
      <CategoryPicker
        selected={["INFRASTRUCTURE", "EDUCATION", "GARBAGE"]}
        onChange={handleChange}
      />
    );

    const waterBtn = screen.getByRole("button", { name: /Water Supply/i });
    await user.click(waterBtn);
    // Should not add 4th
    expect(handleChange).not.toHaveBeenCalledWith([
      "INFRASTRUCTURE",
      "EDUCATION",
      "GARBAGE",
      "WATER_SUPPLY",
    ]);
  });

  it("shows error message when provided", () => {
    render(
      <CategoryPicker
        selected={[]}
        onChange={vi.fn()}
        error="Select at least 1 category"
      />
    );
    expect(screen.getByRole("alert").textContent).toContain("Select at least 1 category");
  });
});

describe("LocationField", () => {
  it("shows initial empty state and resolves state when pin dropped", async () => {
    const handleChange = vi.fn();
    const handleStateResolved = vi.fn();

    const { rerender } = render(
      <LocationField
        value={null}
        onChange={handleChange}
        onStateResolved={handleStateResolved}
      />
    );

    expect(screen.getByText("No location selected yet.")).toBeDefined();

    // Rerender with valid Punjab coordinates
    rerender(
      <LocationField
        value={{ lat: 30.7333, lon: 76.7794 }}
        onChange={handleChange}
        onStateResolved={handleStateResolved}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Punjab/i)).toBeDefined();
    });
    expect(handleStateResolved).toHaveBeenCalledWith(
      { code: "IN-PB", name: "Punjab" },
      false
    );
  });

  it("shows outside India error when point is outside India", async () => {
    const handleStateResolved = vi.fn();

    render(
      <LocationField
        value={{ lat: 51.5074, lon: -0.1278 }}
        onChange={vi.fn()}
        onStateResolved={handleStateResolved}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText(/This location is outside India. Pick a location within India./i)
      ).toBeDefined();
    });
    expect(handleStateResolved).toHaveBeenCalledWith(null, true);
  });
});

describe("PostForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disables submit button until required fields are valid and location is inside India", async () => {
    const user = userEvent.setup();
    renderWithClient(<PostForm />);

    const submitBtn = screen.getByRole("button", { name: /Report Issue/i }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    // Fill title
    const titleInput = screen.getByLabelText(/Title/i);
    fireEvent.change(titleInput, { target: { value: "Broken water main on Sector 17" } });

    // Fill description
    const descInput = screen.getByLabelText(/Description/i);
    fireEvent.change(descInput, { target: { value: "Water gushing onto main arterial road causing severe flooding." } });

    // Pick category
    const catBtn = screen.getByRole("button", { name: /Water Supply/i });
    await user.click(catBtn);

    // Pick London (outside India)
    const pickLondon = screen.getByTestId("pick-london");
    await user.click(pickLondon);

    await waitFor(() => {
      expect(
        screen.getByText(/This location is outside India. Pick a location within India./i)
      ).toBeDefined();
    });
    expect(submitBtn.disabled).toBe(true);

    // Pick Chandigarh (inside India)
    const pickChandigarh = screen.getByTestId("pick-chandigarh");
    await user.click(pickChandigarh);

    await waitFor(() => {
      expect(screen.getByText(/Punjab/i)).toBeDefined();
    });
    expect(submitBtn.disabled).toBe(false);
  });

  it("submits form successfully and navigates to new post", async () => {
    const user = userEvent.setup();
    const mockPostResponse = {
      data: {
        id: "post-12345",
        title: "Pothole hazard",
        description: "Large crater on main road",
        state: "IN-PB",
        stateName: "Punjab",
      },
    };
    vi.spyOn(api, "post").mockResolvedValueOnce(mockPostResponse as unknown as AxiosResponse);

    renderWithClient(<PostForm />);

    fireEvent.change(screen.getByLabelText(/Title/i), { target: { value: "Pothole hazard" } });
    fireEvent.change(screen.getByLabelText(/Description/i), { target: { value: "Large crater on main road" } });
    await user.click(screen.getByRole("button", { name: /Roads & Infrastructure/i }));
    await user.click(screen.getByTestId("pick-chandigarh"));

    const submitBtn = screen.getByRole("button", { name: /Report Issue/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/posts", expect.objectContaining({
        title: "Pothole hazard",
        description: "Large crater on main road",
        categories: ["INFRASTRUCTURE"],
        latitude: 30.7333,
        longitude: 76.7794,
      }));
      expect(mockPush).toHaveBeenCalledWith("/post/post-12345");
    });
  });

  it("shows 429 banner when rate limit is exceeded", async () => {
    const user = userEvent.setup();
    const axiosError = new AxiosError("Too Many Requests");
    axiosError.response = {
      status: 429,
      statusText: "Too Many Requests",
      headers: {},
      config: {} as unknown as InternalAxiosRequestConfig,
      data: { message: "Rate limit exceeded" },
    };
    vi.spyOn(api, "post").mockRejectedValueOnce(axiosError);

    renderWithClient(<PostForm />);

    fireEvent.change(screen.getByLabelText(/Title/i), { target: { value: "Pothole hazard" } });
    fireEvent.change(screen.getByLabelText(/Description/i), { target: { value: "Large crater on main road" } });
    await user.click(screen.getByRole("button", { name: /Roads & Infrastructure/i }));
    await user.click(screen.getByTestId("pick-chandigarh"));

    const submitBtn = screen.getByRole("button", { name: /Report Issue/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/limit is 5 issues per minute/i)).toBeDefined();
    });
  });
});
