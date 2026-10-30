import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useGeolocation } from "./useGeolocation";

describe("useGeolocation", () => {
  const originalGeolocation = navigator.geolocation;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(navigator, "geolocation", {
      value: originalGeolocation,
      writable: true,
      configurable: true,
    });
  });

  it("starts in idle status with null coords", () => {
    const { result } = renderHook(() => useGeolocation());
    expect(result.current.status).toBe("idle");
    expect(result.current.coords).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("sets status to granted and updates coords on successful position retrieval", () => {
    const mockGetCurrentPosition = vi.fn((success) => {
      success({
        coords: {
          latitude: 28.6139,
          longitude: 77.209,
        },
      });
    });

    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: mockGetCurrentPosition },
      writable: true,
      configurable: true,
    });

    const { result } = renderHook(() => useGeolocation());

    act(() => {
      result.current.requestLocation();
    });

    expect(result.current.status).toBe("granted");
    expect(result.current.coords).toEqual({ lat: 28.6139, lon: 77.209 });
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("sets status to denied on PERMISSION_DENIED", () => {
    const mockGetCurrentPosition = vi.fn((_, error) => {
      error({
        code: 1, // PERMISSION_DENIED
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: mockGetCurrentPosition },
      writable: true,
      configurable: true,
    });

    const { result } = renderHook(() => useGeolocation());

    act(() => {
      result.current.requestLocation();
    });

    expect(result.current.status).toBe("denied");
    expect(result.current.error).toBe("Location permission denied");
    expect(result.current.coords).toBeNull();
  });

  it("sets status to timeout on TIMEOUT", () => {
    const mockGetCurrentPosition = vi.fn((_, error) => {
      error({
        code: 3, // TIMEOUT
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: mockGetCurrentPosition },
      writable: true,
      configurable: true,
    });

    const { result } = renderHook(() => useGeolocation());

    act(() => {
      result.current.requestLocation();
    });

    expect(result.current.status).toBe("timeout");
    expect(result.current.error).toBe("Location request timed out");
  });

  it("sets status to unavailable on POSITION_UNAVAILABLE", () => {
    const mockGetCurrentPosition = vi.fn((_, error) => {
      error({
        code: 2, // POSITION_UNAVAILABLE
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: mockGetCurrentPosition },
      writable: true,
      configurable: true,
    });

    const { result } = renderHook(() => useGeolocation());

    act(() => {
      result.current.requestLocation();
    });

    expect(result.current.status).toBe("unavailable");
    expect(result.current.error).toBe("Location unavailable");
  });

  it("sets status to unavailable when navigator.geolocation is missing", () => {
    Object.defineProperty(navigator, "geolocation", {
      value: undefined,
      writable: true,
      configurable: true,
    });

    const { result } = renderHook(() => useGeolocation());

    act(() => {
      result.current.requestLocation();
    });

    expect(result.current.status).toBe("unavailable");
    expect(result.current.error).toContain("Geolocation is not supported");
  });

  it("clears location on clearLocation()", () => {
    const mockGetCurrentPosition = vi.fn((success) => {
      success({
        coords: { latitude: 12.9716, longitude: 77.5946 },
      });
    });

    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: mockGetCurrentPosition },
      writable: true,
      configurable: true,
    });

    const { result } = renderHook(() => useGeolocation());

    act(() => {
      result.current.requestLocation();
    });
    expect(result.current.status).toBe("granted");

    act(() => {
      result.current.clearLocation();
    });

    expect(result.current.status).toBe("idle");
    expect(result.current.coords).toBeNull();
    expect(result.current.error).toBeNull();
  });
});

