import { describe, it, expect, beforeEach, vi } from "vitest";
import { getUserPrefs, setUserPrefs } from "./prefs";

describe("user preferences (prefs.ts)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("returns default preferences when nothing stored", () => {
    const prefs = getUserPrefs("alice");
    expect(prefs).toEqual({ hideStatePicker: false });
  });

  it("stores and retrieves hideStatePicker = true", () => {
    setUserPrefs("alice", { hideStatePicker: true });
    const prefs = getUserPrefs("alice");
    expect(prefs.hideStatePicker).toBe(true);

    const raw = localStorage.getItem("exposeit:prefs:alice");
    expect(raw).toBe(JSON.stringify({ hideStatePicker: true }));
  });

  it("stores and retrieves hideStatePicker = false", () => {
    setUserPrefs("alice", { hideStatePicker: false });
    const prefs = getUserPrefs("alice");
    expect(prefs.hideStatePicker).toBe(false);
  });

  it("isolates preferences across different users", () => {
    setUserPrefs("alice", { hideStatePicker: true });
    setUserPrefs("bob", { hideStatePicker: false });

    expect(getUserPrefs("alice").hideStatePicker).toBe(true);
    expect(getUserPrefs("bob").hideStatePicker).toBe(false);
  });

  it("returns hideStatePicker = false when localStorage throws (private mode / quota)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    const prefs = getUserPrefs("alice");
    expect(prefs.hideStatePicker).toBe(false);
  });

  it("silently handles localStorage throw on write", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError: Access Denied");
    });

    expect(() => {
      setUserPrefs("alice", { hideStatePicker: true });
    }).not.toThrow();
  });
});

