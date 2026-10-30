"use client";

import { useState, useCallback } from "react";

export type GeolocationStatus =
  | "idle"
  | "loading"
  | "granted"
  | "denied"
  | "unavailable"
  | "timeout";

export interface GeolocationState {
  coords: { lat: number; lon: number } | null;
  error: string | null;
  loading: boolean;
  status: GeolocationStatus;
}

export function useGeolocation() {
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>("idle");

  const requestLocation = useCallback(
    (onSuccess?: (coords: { lat: number; lon: number }) => void) => {
      if (typeof window === "undefined" || !navigator.geolocation) {
        setStatus("unavailable");
        setError("Geolocation is not supported by your browser");
        return;
      }

      setStatus("loading");
      setError(null);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newCoords = {
            lat: Math.round(position.coords.latitude * 10000) / 10000,
            lon: Math.round(position.coords.longitude * 10000) / 10000,
          };
          setCoords(newCoords);
          setStatus("granted");
          onSuccess?.(newCoords);
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setStatus("denied");
            setError("Location permission denied");
          } else if (err.code === err.TIMEOUT) {
            setStatus("timeout");
            setError("Location request timed out");
          } else {
            setStatus("unavailable");
            setError("Location unavailable");
          }
        },
        { timeout: 10000, maximumAge: 60000 }
      );
    },
    []
  );

  const clearLocation = useCallback(() => {
    setCoords(null);
    setError(null);
    setStatus("idle");
  }, []);

  return {
    coords,
    error,
    loading: status === "loading",
    status,
    requestLocation,
    clearLocation,
  };
}
