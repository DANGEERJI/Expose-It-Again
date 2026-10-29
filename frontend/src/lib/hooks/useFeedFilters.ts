"use client";

import { useMemo, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  parseFilters,
  serializeFilters,
  type FeedFilters,
} from "@/lib/filters";

export function useFeedFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);

  const setFilters = useCallback(
    (newFilters: FeedFilters, options?: { push?: boolean }) => {
      const sp = serializeFilters(newFilters);
      const queryStr = sp.toString();
      const targetUrl = queryStr ? `/dashboard?${queryStr}` : "/dashboard";
      if (options?.push) {
        router.push(targetUrl);
      } else {
        router.replace(targetUrl);
      }
    },
    [router]
  );

  const updateFilter = useCallback(
    <K extends keyof FeedFilters>(
      key: K,
      value: FeedFilters[K],
      options?: { push?: boolean }
    ) => {
      const next = { ...filters, [key]: value };
      if (
        value === undefined ||
        value === null ||
        (Array.isArray(value) && value.length === 0)
      ) {
        delete next[key];
      }
      setFilters(next, options);
    },
    [filters, setFilters]
  );

  const removeFilter = useCallback(
    (key: keyof FeedFilters) => {
      const next = { ...filters };
      delete next[key];
      if (key === "lat" || key === "lon" || key === "r") {
        delete next.lat;
        delete next.lon;
        delete next.r;
      }
      setFilters(next);
    },
    [filters, setFilters]
  );

  const clearAllFilters = useCallback(() => {
    setFilters({ sort: "latest" });
  }, [setFilters]);

  return {
    filters,
    setFilters,
    updateFilter,
    removeFilter,
    clearAllFilters,
  };
}
