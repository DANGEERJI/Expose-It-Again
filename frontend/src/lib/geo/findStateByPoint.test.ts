import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import { findStateByPoint, clearGeoJSONCache } from "./geojson";

describe("findStateByPoint", () => {
  beforeEach(() => {
    clearGeoJSONCache();
    const geojsonPath = path.resolve(
      __dirname,
      "../../../public/geo/india-states.simplified.geojson"
    );
    const geojson = JSON.parse(fs.readFileSync(geojsonPath, "utf8"));

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => geojson,
      })
    );
  });

  it("resolves Delhi coordinates (28.6139, 77.2090) to IN-DL", async () => {
    const state = await findStateByPoint(28.6139, 77.209);
    expect(state).not.toBeNull();
    expect(state?.code).toBe("IN-DL");
    expect(state?.name).toBe("Delhi");
  });

  it("resolves Punjab / Mohali coordinates (30.7046, 76.7179) to IN-PB", async () => {
    const state = await findStateByPoint(30.7046, 76.7179);
    expect(state).not.toBeNull();
    expect(state?.code).toBe("IN-PB");
    expect(state?.name).toBe("Punjab");
  });

  it("resolves Mumbai coordinates (19.0760, 72.8777) to IN-MH", async () => {
    const state = await findStateByPoint(19.076, 72.8777);
    expect(state).not.toBeNull();
    expect(state?.code).toBe("IN-MH");
    expect(state?.name).toBe("Maharashtra");
  });

  it("resolves Bengaluru coordinates (12.9716, 77.5946) to IN-KA", async () => {
    const state = await findStateByPoint(12.9716, 77.5946);
    expect(state).not.toBeNull();
    expect(state?.code).toBe("IN-KA");
    expect(state?.name).toBe("Karnataka");
  });

  it("returns null for London coordinates (51.5074, -0.1278) outside India", async () => {
    const state = await findStateByPoint(51.5074, -0.1278);
    expect(state).toBeNull();
  });

  it("returns null for Arabian Sea far offshore (15.0, 68.0) outside India", async () => {
    const state = await findStateByPoint(15.0, 68.0);
    expect(state).toBeNull();
  });
});

