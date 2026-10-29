import { isValidStateCode } from "./geo/states";
import { CATEGORIES } from "./categories";
import type { PostCategory } from "./types";
import type { PostsQueryParams } from "./api/posts";

export type SortOption = "latest" | "top" | "relevance";

export interface FeedFilters {
  q?: string;
  state?: string;
  cat?: PostCategory[];
  lat?: number;
  lon?: number;
  r?: number;
  sort?: SortOption;
}

const VALID_CATEGORIES = new Set<string>(CATEGORIES.map((c) => c.value));
const VALID_SORTS = new Set<SortOption>(["latest", "top", "relevance"]);

/**
 * Parses searchParams into strongly-typed FeedFilters.
 * Unknown or invalid values are dropped silently without throwing.
 */
export function parseFilters(
  searchParams: URLSearchParams | { get: (key: string) => string | null } | Record<string, string | string[] | undefined>
): FeedFilters {
  const getParam = (key: string): string | null => {
    if ("get" in searchParams && typeof searchParams.get === "function") {
      return searchParams.get(key);
    }
    const val = (searchParams as Record<string, string | string[] | undefined>)[key];
    if (Array.isArray(val)) return val[0] ?? null;
    return val ?? null;
  };

  const filters: FeedFilters = {};

  // 1. Search Query `q`
  const rawQ = getParam("q");
  if (rawQ) {
    const trimmed = rawQ.trim().slice(0, 100);
    if (trimmed) {
      filters.q = trimmed;
    }
  }

  // 2. State `state`
  const rawState = getParam("state");
  if (rawState) {
    const trimmedState = rawState.trim().toUpperCase();
    if (isValidStateCode(trimmedState)) {
      filters.state = trimmedState;
    }
  }

  // 3. Categories `cat`
  const rawCat = getParam("cat");
  if (rawCat) {
    const parts = rawCat.split(",");
    const validCats = new Set<PostCategory>();
    for (const part of parts) {
      const trimmed = part.trim().toUpperCase();
      if (VALID_CATEGORIES.has(trimmed)) {
        validCats.add(trimmed as PostCategory);
      }
    }
    if (validCats.size > 0) {
      filters.cat = Array.from(validCats);
    }
  }

  // 4. Coordinates `lat` and `lon`
  const rawLat = getParam("lat");
  const rawLon = getParam("lon");
  if (rawLat !== null && rawLon !== null) {
    const parsedLat = Number(rawLat);
    const parsedLon = Number(rawLon);
    if (
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLon) &&
      parsedLat >= -90 &&
      parsedLat <= 90 &&
      parsedLon >= -180 &&
      parsedLon <= 180
    ) {
      filters.lat = parsedLat;
      filters.lon = parsedLon;

      // 5. Radius `r` (only when lat and lon are present)
      const rawR = getParam("r");
      if (rawR !== null) {
        const parsedR = Number(rawR);
        if (Number.isFinite(parsedR)) {
          filters.r = Math.min(100, Math.max(0.1, Math.round(parsedR * 10) / 10));
        } else {
          filters.r = 10;
        }
      } else {
        filters.r = 10;
      }
    }
  }

  // 6. Sort `sort`
  const rawSort = getParam("sort");
  const defaultSort: SortOption = filters.q ? "relevance" : "latest";

  if (rawSort && VALID_SORTS.has(rawSort as SortOption)) {
    const sortVal = rawSort as SortOption;
    if (sortVal === "relevance" && !filters.q) {
      // Relevance sort without q is dropped
      filters.sort = "latest";
    } else {
      filters.sort = sortVal;
    }
  } else {
    filters.sort = defaultSort;
  }

  return filters;
}

/**
 * Serializes FeedFilters into a URLSearchParams instance.
 * Defaults (r=10, default sort) are omitted to keep the URL concise.
 */
export function serializeFilters(filters: FeedFilters): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.q) {
    params.set("q", filters.q);
  }

  if (filters.state) {
    params.set("state", filters.state);
  }

  if (filters.cat && filters.cat.length > 0) {
    params.set("cat", filters.cat.join(","));
  }

  if (filters.lat !== undefined && filters.lon !== undefined) {
    params.set("lat", String(filters.lat));
    params.set("lon", String(filters.lon));

    if (filters.r !== undefined && filters.r !== 10) {
      params.set("r", String(filters.r));
    }
  }

  const defaultSort: SortOption = filters.q ? "relevance" : "latest";
  if (filters.sort && filters.sort !== defaultSort) {
    params.set("sort", filters.sort);
  }

  return params;
}

/**
 * Converts FeedFilters to PostsQueryParams for GET /api/posts.
 * Maps URL `cat` -> `categories`, `r` -> `radiusKm`.
 * Ensures `sort=relevance` is NEVER sent without `q`.
 */
export function filtersToApiParams(
  filters: FeedFilters,
  page = 0,
  size = 20
): PostsQueryParams {
  const params: PostsQueryParams = {
    page,
    size,
  };

  if (filters.q) {
    params.q = filters.q;
  }

  if (filters.state) {
    params.state = filters.state;
  }

  if (filters.cat && filters.cat.length > 0) {
    params.categories = filters.cat.join(",");
  }

  if (filters.lat !== undefined && filters.lon !== undefined) {
    params.lat = filters.lat;
    params.lon = filters.lon;
    params.radiusKm = filters.r ?? 10;
  }

  if (filters.sort) {
    if (filters.sort === "relevance") {
      if (filters.q) {
        params.sort = "relevance";
      } else {
        params.sort = "latest";
      }
    } else {
      params.sort = filters.sort;
    }
  }

  return params;
}

/**
 * Normalizes filters to a canonical query string for React Query keys.
 */
export function normalizeFilters(filters: FeedFilters): string {
  const sp = serializeFilters(filters);
  sp.sort();
  return sp.toString();
}
