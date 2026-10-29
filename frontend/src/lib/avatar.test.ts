import { describe, it, expect } from "vitest";
import { getAvatarColors, getAvatarInitial, hashString, AVATAR_PALETTE } from "./avatar";

describe("avatar utils", () => {
  it("generates deterministic colors based on username", () => {
    const color1 = getAvatarColors("alice");
    const color2 = getAvatarColors("alice");
    expect(color1).toEqual(color2);

    // Case-insensitive
    const colorUpper = getAvatarColors("ALICE");
    expect(colorUpper).toEqual(color1);
  });

  it("returns a color from AVATAR_PALETTE", () => {
    const color = getAvatarColors("bob");
    expect(AVATAR_PALETTE).toContainEqual(color);
  });

  it("handles empty or blank username gracefully", () => {
    const colorEmpty = getAvatarColors("");
    expect(colorEmpty).toEqual(AVATAR_PALETTE[0]);
    const colorBlank = getAvatarColors("   ");
    expect(colorBlank).toEqual(AVATAR_PALETTE[0]);
  });

  it("extracts uppercase initial correctly", () => {
    expect(getAvatarInitial("alice")).toBe("A");
    expect(getAvatarInitial("  bob  ")).toBe("B");
    expect(getAvatarInitial("123user")).toBe("1");
    expect(getAvatarInitial("")).toBe("?");
    expect(getAvatarInitial("   ")).toBe("?");
  });

  it("hashString produces non-negative integer", () => {
    expect(hashString("test")).toBeGreaterThanOrEqual(0);
    expect(hashString("another-string")).toBeGreaterThanOrEqual(0);
  });
});

