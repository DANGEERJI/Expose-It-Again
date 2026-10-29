import { describe, it, expect } from "vitest";
import { CATEGORIES, CATEGORY_MAP, getCategoryMeta, isValidCategory } from "./categories";

describe("categories utils", () => {
  it("contains all 7 canonical categories", () => {
    expect(CATEGORIES).toHaveLength(7);
    const keys = Object.keys(CATEGORY_MAP);
    expect(keys).toContain("EDUCATION");
    expect(keys).toContain("GARBAGE");
    expect(keys).toContain("INFRASTRUCTURE");
    expect(keys).toContain("WATER_SUPPLY");
    expect(keys).toContain("CORRUPTION");
    expect(keys).toContain("PUBLIC_TRANSPORT");
    expect(keys).toContain("OTHER");
  });

  it("validates valid categories correctly", () => {
    expect(isValidCategory("GARBAGE")).toBe(true);
    expect(isValidCategory("garbage")).toBe(true);
    expect(isValidCategory("UNKNOWN")).toBe(false);
  });

  it("returns metadata with label, icon and color", () => {
    const meta = getCategoryMeta("INFRASTRUCTURE");
    expect(meta.label).toBe("Roads & Infrastructure");
    expect(meta.color).toBe("#FBBF24");
    expect(meta.icon).toBeDefined();

    // Fallback to OTHER
    const unknown = getCategoryMeta("SOMETHING_ELSE");
    expect(unknown.value).toBe("OTHER");
    expect(unknown.color).toBe("#94A3B8");
  });
});

