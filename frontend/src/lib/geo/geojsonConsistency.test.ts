import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { geoArea } from "d3-geo";
import { INDIAN_STATES, INDIAN_STATES_MAP } from "./states";
import type { StateFeature, StateFeatureCollection } from "./geojson";

describe("GeoJSON and Canonical States Consistency", () => {
  const geojsonPath = path.resolve(
    __dirname,
    "../../../public/geo/india-states.simplified.geojson"
  );
  const rawData = fs.readFileSync(geojsonPath, "utf8");
  const geojson = JSON.parse(rawData) as StateFeatureCollection;

  it("contains exactly 36 features in the GeoJSON", () => {
    expect(geojson.type).toBe("FeatureCollection");
    expect(geojson.features).toHaveLength(36);
  });

  it("asserts every feature code in GeoJSON exists in the 36-row table", () => {
    geojson.features.forEach((feature: StateFeature) => {
      const code = feature.properties?.code;
      expect(code).toBeDefined();
      expect(INDIAN_STATES_MAP[code]).toBeDefined();
      expect(INDIAN_STATES_MAP[code].name).toBe(feature.properties?.name);
    });
  });

  it("asserts every code in the 36-row table exists in the GeoJSON", () => {
    const geojsonCodes = new Set(
      geojson.features.map((f: StateFeature) => f.properties?.code)
    );
    INDIAN_STATES.forEach((state) => {
      expect(geojsonCodes.has(state.code)).toBe(true);
    });
  });

  it("asserts RFC 7946 winding order (geoArea < 2*PI) for every feature", () => {
    geojson.features.forEach((feature: StateFeature) => {
      const area = geoArea(feature);
      expect(area).toBeLessThan(2 * Math.PI);
    });
  });
});
