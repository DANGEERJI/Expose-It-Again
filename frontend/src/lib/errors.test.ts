import { describe, it, expect } from "vitest";
import { getErrorMessage } from "./errors";
import { AxiosError, AxiosHeaders, AxiosResponse } from "axios";

function createAxiosError({
  status,
  data,
  code,
  message,
}: {
  status?: number;
  data?: unknown;
  code?: string;
  message?: string;
}): AxiosError {
  const headers = new AxiosHeaders();
  const config = { headers };
  const response: AxiosResponse = {
    status: status ?? 500,
    statusText: "Error",
    headers: {},
    config,
    data,
  };
  return new AxiosError(message || "Axios Error", code, config, {}, response);
}

describe("getErrorMessage", () => {
  it("handles 429 Too Many Requests", () => {
    const error = createAxiosError({ status: 429 });
    expect(getErrorMessage(error)).toBe("Too many requests, slow down");
  });

  it("handles network errors (ERR_NETWORK code)", () => {
    const error = new AxiosError("Network Error", "ERR_NETWORK");
    expect(getErrorMessage(error)).toBe("Can't reach server");
  });

  it("handles plain Error with 'Network Error' message", () => {
    const error = new Error("Network Error");
    expect(getErrorMessage(error)).toBe("Can't reach server");
  });

  it("handles string response body", () => {
    const error = createAxiosError({
      status: 400,
      data: "Invalid UUID string format",
    });
    expect(getErrorMessage(error)).toBe("Invalid UUID string format");
  });

  it("handles object body with { message }", () => {
    const error = createAxiosError({
      status: 401,
      data: { message: "Bad credentials" },
    });
    expect(getErrorMessage(error)).toBe("Bad credentials");
  });

  it("handles object body with { error } when message is absent", () => {
    const error = createAxiosError({
      status: 403,
      data: { error: "Access Denied" },
    });
    expect(getErrorMessage(error)).toBe("Access Denied");
  });

  it("handles object body with { errors: { field: msg } }", () => {
    const error = createAxiosError({
      status: 400,
      data: {
        errors: {
          title: "Title must be between 3 and 100 characters",
          latitude: "lat must be between -90 and 90",
        },
      },
    });
    const msg = getErrorMessage(error);
    expect(msg).toContain("title: Title must be between 3 and 100 characters");
    expect(msg).toContain("latitude: lat must be between -90 and 90");
  });

  it("handles fallback to general error message", () => {
    const error = new Error("Something broke");
    expect(getErrorMessage(error)).toBe("Something broke");
  });

  it("handles raw string error", () => {
    expect(getErrorMessage("Raw error message")).toBe("Raw error message");
  });

  it("returns default message for unknown error types", () => {
    expect(getErrorMessage(null)).toBe(
      "An unexpected error occurred. Please try again."
    );
  });
});
