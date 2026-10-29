import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import React from "react";
import api from "@/lib/axios";
import { useStatesSummary } from "./useStatesSummary";

const mockStates = [
  { code: "IN-PB", name: "Punjab", postCount: 14 },
  { code: "IN-DL", name: "Delhi", postCount: 5 },
  { code: "IN-MH", name: "Maharashtra", postCount: 0 },
];

const server = setupServer(
  http.get("http://localhost:8080/api/states", () => {
    return HttpResponse.json(mockStates);
  }),
  http.get("*/api/states", () => {
    return HttpResponse.json(mockStates);
  })
);

const originalAdapter = api.defaults.adapter;

beforeAll(() => {
  api.defaults.adapter = "fetch";
  server.listen();
});
afterEach(() => server.resetHandlers());
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  server.close();
});

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
  const QueryWrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  QueryWrapper.displayName = "QueryWrapper";
  return QueryWrapper;
}

describe("useStatesSummary hook", () => {
  it("fetches states summary successfully and computes countsByCode", async () => {
    const { result } = renderHook(() => useStatesSummary(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.states).toEqual(mockStates);
    expect(result.current.countsByCode).toEqual({
      "IN-PB": 14,
      "IN-DL": 5,
      "IN-MH": 0,
    });
  });

  it("handles error when GET /api/states fails", async () => {
    server.use(
      http.get("http://localhost:8080/api/states", () => {
        return new HttpResponse(null, { status: 500 });
      }),
      http.get("*/api/states", () => {
        return new HttpResponse(null, { status: 500 });
      })
    );

    const { result } = renderHook(() => useStatesSummary(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.states).toEqual([]);
    expect(result.current.countsByCode).toEqual({});
  });
});
