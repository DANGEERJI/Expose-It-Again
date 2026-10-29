import { describe, it, expect } from "vitest";
import {
  validateNextPath,
  isPublicPath,
  isAuthOnlyPath,
  STATE_PICKER_ENABLED,
  getPostLoginRedirect,
} from "./routes";

describe("routes and next validator", () => {
  it("accepts valid relative paths starting with a single slash", () => {
    expect(validateNextPath("/dashboard")).toBe("/dashboard");
    expect(validateNextPath("/post/123")).toBe("/post/123");
    expect(validateNextPath("/explore?state=IN-PB")).toBe("/explore?state=IN-PB");
    expect(validateNextPath("/u/alice")).toBe("/u/alice");
  });

  it("rejects open-redirect double slash patterns", () => {
    expect(validateNextPath("//evil.com")).toBeNull();
    expect(validateNextPath("//attacker.org/path")).toBeNull();
  });

  it("rejects backslash patterns", () => {
    expect(validateNextPath("/\\evil.com")).toBeNull();
    expect(validateNextPath("/\\attacker")).toBeNull();
  });

  it("rejects external absolute URLs without leading slash", () => {
    expect(validateNextPath("https://evil.com")).toBeNull();
    expect(validateNextPath("http://evil.com")).toBeNull();
    expect(validateNextPath("javascript:alert(1)")).toBeNull();
    expect(validateNextPath("dashboard")).toBeNull();
  });

  it("rejects null, undefined, or empty values", () => {
    expect(validateNextPath(null)).toBeNull();
    expect(validateNextPath(undefined)).toBeNull();
    expect(validateNextPath("")).toBeNull();
    expect(validateNextPath("   ")).toBeNull();
  });

  it("identifies public and auth routes correctly", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/register")).toBe(true);
    expect(isPublicPath("/dashboard")).toBe(false);

    expect(isAuthOnlyPath("/login")).toBe(true);
    expect(isAuthOnlyPath("/register")).toBe(true);
    expect(isAuthOnlyPath("/")).toBe(false);
  });

  describe("getPostLoginRedirect", () => {
    it("exports STATE_PICKER_ENABLED default as false in Phase 2", () => {
      expect(STATE_PICKER_ENABLED).toBe(false);
    });

    it("redirects to dashboard or validated next when STATE_PICKER_ENABLED is false", () => {
      // Without next param
      expect(getPostLoginRedirect({ hideStatePicker: false }, null, false)).toBe("/dashboard");
      // With next param
      expect(getPostLoginRedirect({ hideStatePicker: false }, "/explore", false)).toBe("/explore");
      // Even if hideStatePicker is true
      expect(getPostLoginRedirect({ hideStatePicker: true }, "/post/abc", false)).toBe("/post/abc");
    });

    it("redirects to pick-state when STATE_PICKER_ENABLED is true and hideStatePicker is false", () => {
      expect(getPostLoginRedirect({ hideStatePicker: false }, null, true)).toBe("/pick-state");
      expect(getPostLoginRedirect({ hideStatePicker: false }, "/explore", true)).toBe("/pick-state?next=%2Fexplore");
    });

    it("bypasses pick-state when STATE_PICKER_ENABLED is true but hideStatePicker is true", () => {
      expect(getPostLoginRedirect({ hideStatePicker: true }, null, true)).toBe("/dashboard");
      expect(getPostLoginRedirect({ hideStatePicker: true }, "/explore", true)).toBe("/explore");
    });
  });
});

