import { describe, it, expect } from "vitest";
import {
  parseFilters,
  serializeFilters,
  filtersToApiParams,
  normalizeFilters,
  type FeedFilters,
} from "./filters";

describe("filters.ts URL filter parser and serializer", () => {
  it("parses valid filter query parameters correctly", () => {
    const sp = new URLSearchParams(
      "q=pothole&state=IN-PB&cat=GARBAGE,WATER_SUPPLY&sort=latest&lat=30.77&lon=76.57&r=15"
    );
    const parsed = parseFilters(sp);

    expect(parsed.q).toBe("pothole");
    expect(parsed.state).toBe("IN-PB");
    expect(parsed.cat).toEqual(["GARBAGE", "WATER_SUPPLY"]);
    expect(parsed.sort).toBe("latest");
    expect(parsed.lat).toBe(30.77);
    expect(parsed.lon).toBe(76.57);
    expect(parsed.r).toBe(15);
  });

  it("handles round-trip parse -> serialize -> parse", () => {
    const original: FeedFilters = {
      q: "drainage issue",
      state: "IN-DL",
      cat: ["INFRASTRUCTURE", "EDUCATION"],
      lat: 28.6139,
      lon: 77.209,
      r: 25,
      sort: "top",
    };

    const serialized = serializeFilters(original);
    const roundTripped = parseFilters(serialized);

    expect(roundTripped).toEqual(original);
  });

  it("drops invalid or unknown state codes silently", () => {
    const sp = new URLSearchParams("state=INVALID_CODE");
    const parsed = parseFilters(sp);
    expect(parsed.state).toBeUndefined();
  });

  it("drops unknown categories and removes duplicates", () => {
    const sp = new URLSearchParams("cat=GARBAGE,UNKNOWN_CAT,GARBAGE,INFRASTRUCTURE");
    const parsed = parseFilters(sp);
    expect(parsed.cat).toEqual(["GARBAGE", "INFRASTRUCTURE"]);
  });

  it("drops lat when lon is missing, and drops lon when lat is missing", () => {
    const latOnly = parseFilters(new URLSearchParams("lat=30.77"));
    expect(latOnly.lat).toBeUndefined();
    expect(latOnly.lon).toBeUndefined();
    expect(latOnly.r).toBeUndefined();

    const lonOnly = parseFilters(new URLSearchParams("lon=76.57"));
    expect(lonOnly.lat).toBeUndefined();
    expect(lonOnly.lon).toBeUndefined();
    expect(lonOnly.r).toBeUndefined();
  });

  it("drops coordinates when out of valid numeric ranges", () => {
    const invalidLat = parseFilters(new URLSearchParams("lat=95&lon=76.57"));
    expect(invalidLat.lat).toBeUndefined();
    expect(invalidLat.lon).toBeUndefined();

    const invalidLon = parseFilters(new URLSearchParams("lat=30.77&lon=200"));
    expect(invalidLon.lat).toBeUndefined();
    expect(invalidLon.lon).toBeUndefined();
  });

  it("clamps radius r to 0.1 - 100 with default 10", () => {
    const minClamped = parseFilters(new URLSearchParams("lat=30&lon=76&r=0.01"));
    expect(minClamped.r).toBe(0.1);

    const maxClamped = parseFilters(new URLSearchParams("lat=30&lon=76&r=500"));
    expect(maxClamped.r).toBe(100);

    const defaultR = parseFilters(new URLSearchParams("lat=30&lon=76"));
    expect(defaultR.r).toBe(10);
  });

  it("handles sort defaults: relevance when q is set, latest when q is absent", () => {
    // When q is set and no sort provided -> relevance
    const withQ = parseFilters(new URLSearchParams("q=road"));
    expect(withQ.sort).toBe("relevance");

    // When q is absent and no sort provided -> latest
    const withoutQ = parseFilters(new URLSearchParams("state=IN-PB"));
    expect(withoutQ.sort).toBe("latest");

    // sort=relevance without q is dropped and defaults to latest
    const relevanceNoQ = parseFilters(new URLSearchParams("sort=relevance"));
    expect(relevanceNoQ.sort).toBe("latest");
  });

  it("omits defaults when serializing (r=10 and default sort)", () => {
    const filters: FeedFilters = {
      lat: 30.7,
      lon: 76.5,
      r: 10,
      sort: "latest",
    };
    const serialized = serializeFilters(filters);
    expect(serialized.has("r")).toBe(false);
    expect(serialized.has("sort")).toBe(false);
    expect(serialized.get("lat")).toBe("30.7");
    expect(serialized.get("lon")).toBe("76.5");
  });

  it("trims search query and caps at 100 characters", () => {
    const longString = "a".repeat(150);
    const parsed = parseFilters(new URLSearchParams(`q=  ${longString}  `));
    expect(parsed.q).toHaveLength(100);
    expect(parsed.q).toBe("a".repeat(100));
  });

  it("maps FeedFilters to PostsQueryParams correctly and avoids relevance without q", () => {
    const apiParams = filtersToApiParams({
      q: "water",
      cat: ["WATER_SUPPLY"],
      state: "IN-MH",
      lat: 19.07,
      lon: 72.87,
      r: 20,
      sort: "relevance",
    });

    expect(apiParams.q).toBe("water");
    expect(apiParams.categories).toBe("WATER_SUPPLY");
    expect(apiParams.state).toBe("IN-MH");
    expect(apiParams.radiusKm).toBe(20);
    expect(apiParams.sort).toBe("relevance");

    // Without q, sort cannot be relevance
    const safeParams = filtersToApiParams({
      sort: "relevance",
    });
    expect(safeParams.sort).toBe("latest");
  });

  it("produces deterministic normalized filter strings for React Query keys", () => {
    const key1 = normalizeFilters({ state: "IN-PB", q: "pothole" });
    const key2 = normalizeFilters({ q: "pothole", state: "IN-PB" });
    expect(key1).toBe(key2);
  });
});
