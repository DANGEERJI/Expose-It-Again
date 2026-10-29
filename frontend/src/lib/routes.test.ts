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
    expect(isPublicPath("/pick-state")).toBe(false);
    expect(isPublicPath("/explore")).toBe(false);
    expect(isPublicPath("/create")).toBe(false);
    expect(isPublicPath("/post/abc")).toBe(false);
    expect(isPublicPath("/u/alice")).toBe(false);

    expect(isAuthOnlyPath("/login")).toBe(true);
    expect(isAuthOnlyPath("/register")).toBe(true);
    expect(isAuthOnlyPath("/")).toBe(false);
  });

  describe("getPostLoginRedirect", () => {
    it("exports STATE_PICKER_ENABLED as true in Phase 3", () => {
      expect(STATE_PICKER_ENABLED).toBe(true);
    });

    it("redirects to dashboard or validated next when statePickerEnabled is false", () => {
      // Without next param
      expect(getPostLoginRedirect({ hideStatePicker: false }, null, false)).toBe("/dashboard");
      // With next param
      expect(getPostLoginRedirect({ hideStatePicker: false }, "/explore", false)).toBe("/explore");
      // Even if hideStatePicker is true
      expect(getPostLoginRedirect({ hideStatePicker: true }, "/post/abc", false)).toBe("/post/abc");
      // Drops invalid next
      expect(getPostLoginRedirect({ hideStatePicker: false }, "//evil.com", false)).toBe("/dashboard");
    });

    it("handles hide=false + next -> /pick-state?next=...", () => {
      expect(getPostLoginRedirect({ hideStatePicker: false }, "/explore", true)).toBe("/pick-state?next=%2Fexplore");
      expect(getPostLoginRedirect({ hideStatePicker: false }, "/post/42", true)).toBe("/pick-state?next=%2Fpost%2F42");
    });

    it("handles hide=true + next -> next", () => {
      expect(getPostLoginRedirect({ hideStatePicker: true }, "/explore", true)).toBe("/explore");
      expect(getPostLoginRedirect({ hideStatePicker: true }, "/post/42", true)).toBe("/post/42");
    });

    it("handles hide=true no next -> /dashboard", () => {
      expect(getPostLoginRedirect({ hideStatePicker: true }, null, true)).toBe("/dashboard");
      expect(getPostLoginRedirect({ hideStatePicker: true }, undefined, true)).toBe("/dashboard");
    });

    it("drops invalid next redirect safely", () => {
      expect(getPostLoginRedirect({ hideStatePicker: false }, "//evil.com", true)).toBe("/pick-state");
      expect(getPostLoginRedirect({ hideStatePicker: true }, "https://malicious.org", true)).toBe("/dashboard");
    });
  });
});

