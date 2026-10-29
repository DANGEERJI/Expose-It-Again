import { describe, it, expect } from "vitest";
import { validateNextPath, isPublicPath, isAuthOnlyPath } from "./routes";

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
});

