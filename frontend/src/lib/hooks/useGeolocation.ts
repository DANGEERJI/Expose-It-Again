"use client";

import { useState, useCallback } from "react";

export interface GeolocationState {
  coords: { lat: number; lon: number } | null;
  error: string | null;
  loading: boolean;
}

export function useGeolocation() {
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const requestLocation = useCallback(
    (onSuccess?: (coords: { lat: number; lon: number }) => void) => {
      if (typeof window === "undefined" || !navigator.geolocation) {
        setError("Geolocation is not supported by your browser");
        return;
      }

      setLoading(true);
      setError(null);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newCoords = {
            lat: Math.round(position.coords.latitude * 10000) / 10000,
            lon: Math.round(position.coords.longitude * 10000) / 10000,
          };
          setCoords(newCoords);
          setLoading(false);
          onSuccess?.(newCoords);
        },
        (err) => {
          setLoading(false);
          if (err.code === err.PERMISSION_DENIED) {
            setError("Location permission denied");
          } else {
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
  }, []);

  return {
    coords,
    error,
    loading,
    requestLocation,
    clearLocation,
  };
}
