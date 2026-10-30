import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import api, { onAuthFailure } from "./axios";
import { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from "axios";

describe("axios client and interceptors", () => {
  let originalLocation: Location;
  let requestLogs: { method?: string; url?: string }[] = [];

  beforeEach(() => {
    requestLogs = [];
    originalLocation = window.location;
    delete (window as unknown as { location?: unknown }).location;
    (window as unknown as { location: unknown }).location = {
      pathname: "/dashboard",
      href: "http://localhost:3000/dashboard",
    };
  });

  afterEach(() => {
    (window as unknown as { location: unknown }).location = originalLocation;
    vi.restoreAllMocks();
  });

  const createSuccessResponse = (
    config: InternalAxiosRequestConfig,
    data: unknown = {}
  ): AxiosResponse => ({
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  });

  const createErrorResponse = (
    config: InternalAxiosRequestConfig,
    status: number,
    data: unknown = {}
  ): AxiosError => {
    const response: AxiosResponse = {
      status,
      statusText: "Error",
      headers: {},
      config,
      data,
    };
    return new AxiosError(`Request failed with status code ${status}`, "ERR_BAD_RESPONSE", config, {}, response);
  };

  it("login 401 does not trigger refresh/redirect", async () => {
    api.defaults.adapter = async (config) => {
      requestLogs.push({ method: config.method, url: config.url });
      if (config.url?.includes("/auth/login")) {
        throw createErrorResponse(config, 401, { message: "Invalid credentials" });
      }
      return createSuccessResponse(config);
    };

    let caughtError: AxiosError | unknown;
    try {
      await api.post("/auth/login", { userName: "test", password: "wrong" });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeDefined();
    const axiosError = caughtError as AxiosError;
    expect(axiosError.response?.status).toBe(401);
    // Refresh was NOT called
    expect(requestLogs.some((r) => r.url?.includes("/auth/refresh"))).toBe(false);
    // Window location was NOT changed
    expect(window.location.href).toBe("http://localhost:3000/dashboard");
  });

  it("an expired access token triggers one refresh then retries original request once", async () => {
    let callCount = 0;
    let refreshCalls = 0;

    api.defaults.adapter = async (config) => {
      requestLogs.push({ method: config.method, url: config.url });

      if (config.url?.includes("/auth/refresh")) {
        refreshCalls++;
        return createSuccessResponse(config, { message: "refreshed" });
      }

      if (config.url?.includes("/posts/trending")) {
        callCount++;
        if (callCount === 1) {
          throw createErrorResponse(config, 401, { message: "Token expired" });
        }
        return createSuccessResponse(config, { content: [{ id: "123" }] });
      }

      return createSuccessResponse(config);
    };

    const res = await api.get<{ content: { id: string }[] }>("/posts/trending");
    expect(res.status).toBe(200);
    expect(res.data.content[0].id).toBe("123");
    expect(refreshCalls).toBe(1);
    expect(callCount).toBe(2); // Initial attempt + 1 retry
  });

  it("a failed refresh calls logout and redirects only when not already on auth page", async () => {
    window.location.pathname = "/dashboard";
    window.location.href = "http://localhost:3000/dashboard";

    let logoutCalled = false;

    api.defaults.adapter = async (config) => {
      requestLogs.push({ method: config.method, url: config.url });

      if (config.url?.includes("/posts/trending")) {
        throw createErrorResponse(config, 401, { message: "Token expired" });
      }
      if (config.url?.includes("/auth/refresh")) {
        throw createErrorResponse(config, 401, { message: "Refresh token expired" });
      }
      if (config.url?.includes("/auth/logout")) {
        logoutCalled = true;
        return createSuccessResponse(config, { message: "logged out" });
      }
      return createSuccessResponse(config);
    };

    await expect(api.get("/posts/trending")).rejects.toThrow();

    expect(logoutCalled).toBe(true);
    expect(window.location.href).toBe("/login");
  });

  it("a failed refresh does not redirect if already on login page", async () => {
    window.location.pathname = "/login";
    window.location.href = "http://localhost:3000/login";

    api.defaults.adapter = async (config) => {
      if (config.url?.includes("/auth/logout")) {
        return createSuccessResponse(config);
      }
      return createSuccessResponse(config);
    };

    await onAuthFailure();
    expect(window.location.href).toBe("http://localhost:3000/login");
  });

  it("concurrent 401s share a single refresh", async () => {
    let refreshCalls = 0;
    let post1Calls = 0;
    let post2Calls = 0;

    api.defaults.adapter = async (config) => {
      requestLogs.push({ method: config.method, url: config.url });

      if (config.url?.includes("/auth/refresh")) {
        refreshCalls++;
        // Small delay to simulate in-flight refresh
        await new Promise((resolve) => setTimeout(resolve, 50));
        return createSuccessResponse(config, { message: "refreshed" });
      }

      if (config.url?.includes("/posts/1")) {
        post1Calls++;
        if (post1Calls === 1) {
          throw createErrorResponse(config, 401, { message: "Token expired" });
        }
        return createSuccessResponse(config, { id: "1" });
      }

      if (config.url?.includes("/posts/2")) {
        post2Calls++;
        if (post2Calls === 1) {
          throw createErrorResponse(config, 401, { message: "Token expired" });
        }
        return createSuccessResponse(config, { id: "2" });
      }

      return createSuccessResponse(config);
    };

    const [res1, res2] = await Promise.all([
      api.get<{ id: string }>("/posts/1"),
      api.get<{ id: string }>("/posts/2"),
    ]);

    expect(res1.data.id).toBe("1");
    expect(res2.data.id).toBe("2");
    expect(refreshCalls).toBe(1); // Exactly one refresh shared between concurrent calls
  });
});
