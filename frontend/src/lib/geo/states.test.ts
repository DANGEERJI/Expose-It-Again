import { describe, it, expect } from "vitest";
import {
  INDIAN_STATES,
  INDIAN_STATES_MAP,
  SMALL_REGION_CODES,
  getStateByCode,
  isValidStateCode,
  getStateName,
  isSmallRegion,
} from "./states";

describe("states geo utils", () => {
  it("contains exactly 36 canonical Indian states/UTs", () => {
    expect(INDIAN_STATES).toHaveLength(36);
    expect(Object.keys(INDIAN_STATES_MAP)).toHaveLength(36);
  });

  it("identifies JK and Ladakh separately", () => {
    expect(INDIAN_STATES_MAP["IN-JK"]?.name).toBe("Jammu and Kashmir");
    expect(INDIAN_STATES_MAP["IN-LA"]?.name).toBe("Ladakh");
  });

  it("identifies Telangana and Andhra Pradesh separately", () => {
    expect(INDIAN_STATES_MAP["IN-TG"]?.name).toBe("Telangana");
    expect(INDIAN_STATES_MAP["IN-AP"]?.name).toBe("Andhra Pradesh");
  });

  it("identifies merged Dadra and Nagar Haveli and Daman and Diu", () => {
    expect(INDIAN_STATES_MAP["IN-DH"]?.name).toBe("Dadra and Nagar Haveli and Daman and Diu");
  });

  it("validates state codes correctly", () => {
    expect(isValidStateCode("IN-PB")).toBe(true);
    expect(isValidStateCode("in-pb")).toBe(true);
    expect(isValidStateCode("IN-XX")).toBe(false);
  });

  it("retrieves state metadata and names", () => {
    expect(getStateName("IN-PB")).toBe("Punjab");
    expect(getStateName("IN-MH")).toBe("Maharashtra");
    expect(getStateName("UNKNOWN")).toBe("UNKNOWN");
    expect(getStateByCode("IN-DL")?.name).toBe("Delhi");
  });

  it("correctly identifies small regions for map accessibility", () => {
    expect(isSmallRegion("IN-CH")).toBe(true);
    expect(isSmallRegion("IN-DL")).toBe(true);
    expect(isSmallRegion("IN-PB")).toBe(false);
    expect(SMALL_REGION_CODES).toHaveLength(6);
  });
});

