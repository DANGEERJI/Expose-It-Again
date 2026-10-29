import { describe, it, expect } from "vitest";
import { timeAgo, formatDateTime } from "./time";

describe("time utils", () => {
  it("returns 'just now' for recent timestamps", () => {
    const now = new Date();
    expect(timeAgo(now.toISOString())).toBe("just now");
    expect(timeAgo(new Date(Date.now() - 10000))).toBe("just now");
  });

  it("returns relative minutes", () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    expect(timeAgo(tenMinutesAgo)).toMatch(/10 minutes ago/);
  });

  it("returns relative hours", () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000);
    expect(timeAgo(twoHoursAgo)).toMatch(/2 hours ago/);
  });

  it("returns relative days", () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 86400 * 1000);
    expect(timeAgo(threeDaysAgo)).toMatch(/3 days ago/);
  });

  it("handles null or undefined safely", () => {
    expect(timeAgo(null)).toBe("");
    expect(timeAgo(undefined)).toBe("");
    expect(formatDateTime(null)).toBe("");
  });

  it("formats date-time into a readable local string", () => {
    const date = new Date("2026-05-15T10:30:00Z");
    const formatted = formatDateTime(date);
    expect(formatted).toBeTruthy();
    expect(typeof formatted).toBe("string");
  });
});

