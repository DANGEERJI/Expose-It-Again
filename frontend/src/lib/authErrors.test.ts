import { describe, it, expect } from "vitest";
import { AxiosError, AxiosHeaders, AxiosResponse } from "axios";
import { parseAuthError } from "./authErrors";

function createMockAxiosError(
  status?: number,
  data?: unknown,
  headers: Record<string, string> = {}
): AxiosError {
  const axiosHeaders = new AxiosHeaders(headers);
  const response: AxiosResponse = {
    status: status || 0,
    statusText: "",
    headers: headers,
    config: { headers: axiosHeaders },
    data: data,
  };

  const err = new AxiosError(
    "Request failed with status code " + status,
    "ERR_BAD_REQUEST",
    { headers: axiosHeaders },
    null,
    status ? response : undefined
  );
  return err;
}

describe("parseAuthError", () => {
  it("maps 401 Unauthorized to 'Incorrect username or password'", () => {
    const error = createMockAxiosError(401, { message: "Bad credentials" });
    const result = parseAuthError(error, "login");
    expect(result.formError).toBe("Incorrect username or password");
    expect(result.retryAfterSeconds).toBeUndefined();
  });

  it("maps 409 Conflict on register to server message or default", () => {
    const errorWithMessage = createMockAxiosError(409, {
      message: "Username is already taken",
    });
    const resultWithMessage = parseAuthError(errorWithMessage, "register");
    expect(resultWithMessage.formError).toBe("Username is already taken");

    const errorWithoutMessage = createMockAxiosError(409, {});
    const resultWithoutMessage = parseAuthError(errorWithoutMessage, "register");
    expect(resultWithoutMessage.formError).toBe(
      "Username or email is already taken."
    );
  });

  describe("429 Too Many Requests with Retry-After countdown", () => {
    it("extracts numeric Retry-After header and formats message", () => {
      const error = createMockAxiosError(
        429,
        { message: "Rate limit exceeded" },
        { "retry-after": "45" }
      );
      const result = parseAuthError(error, "login");
      expect(result.formError).toBe("Too many attempts. Try again in 45 seconds.");
      expect(result.retryAfterSeconds).toBe(45);
    });

    it("falls back to 60 seconds if Retry-After header is missing or non-numeric", () => {
      const error = createMockAxiosError(429, { message: "Rate limit exceeded" });
      const result = parseAuthError(error, "login");
      expect(result.formError).toBe("Too many attempts. Try again in 60 seconds.");
      expect(result.retryAfterSeconds).toBe(60);
    });
  });

  describe("400 Bad Request field errors", () => {
    it("extracts backend field errors map", () => {
      const error = createMockAxiosError(400, {
        message: "Validation failed",
        errors: {
          userName: "Username must be 3–30 letters, numbers or underscores",
          password: "Password must be 8–72 characters",
        },
      });
      const result = parseAuthError(error, "register");
      expect(result.formError).toBe("Validation failed");
      expect(result.fieldErrors).toEqual({
        userName: "Username must be 3–30 letters, numbers or underscores",
        password: "Password must be 8–72 characters",
      });
    });
  });

  describe("network errors", () => {
    it("handles Axios network error where response is undefined", () => {
      const networkError = createMockAxiosError(undefined);
      const result = parseAuthError(networkError, "login");
      expect(result.formError).toBe(
        "Can't reach the server. Check your connection."
      );
    });

    it("handles standard Error with 'Network Error' message", () => {
      const standardError = new Error("Network Error");
      const result = parseAuthError(standardError, "login");
      expect(result.formError).toBe(
        "Can't reach the server. Check your connection."
      );
    });
  });
});
