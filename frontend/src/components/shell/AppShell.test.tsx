import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { AppShell } from "./AppShell";
import * as authHook from "@/lib/hooks/useCurrentUser";
import * as statesHook from "@/lib/hooks/useStatesSummary";
import type { UseQueryResult } from "@tanstack/react-query";
import type { UserMeResponse } from "@/lib/types";

// Mock router and pathname
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    clear: vi.fn(),
  }),
}));

describe("AppShell component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders shell skeleton when current user is loading", () => {
    vi.spyOn(authHook, "useCurrentUser").mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    } as unknown as UseQueryResult<UserMeResponse, Error>);

    vi.spyOn(statesHook, "useStatesSummary").mockReturnValue({
      states: [],
      isError: false,
      countsByCode: {},
    } as unknown as ReturnType<typeof statesHook.useStatesSummary>);

    render(
      <AppShell>
        <div>Content</div>
      </AppShell>
    );

    expect(screen.queryByText("Content")).toBeNull();
  });

  it("renders accessible landmarks, skip link, nav items, and user profile when loaded", () => {
    vi.spyOn(authHook, "useCurrentUser").mockReturnValue({
      data: {
        userName: "test_citizen",
        createdAt: new Date().toISOString(),
        postCount: 3,
      },
      isLoading: false,
      isError: false,
    } as unknown as UseQueryResult<UserMeResponse, Error>);

    vi.spyOn(statesHook, "useStatesSummary").mockReturnValue({
      states: [
        { code: "IN-PB", name: "Punjab", postCount: 15 },
        { code: "IN-DL", name: "Delhi", postCount: 8 },
      ],
      isError: false,
      countsByCode: { "IN-PB": 15, "IN-DL": 8 },
    } as unknown as ReturnType<typeof statesHook.useStatesSummary>);

    render(
      <AppShell>
        <div id="test-child">Dashboard Feed</div>
      </AppShell>
    );

    // 1. Skip to content link
    const skipLink = screen.getByRole("link", { name: "Skip to content" });
    expect(skipLink).toBeDefined();
    expect(skipLink.getAttribute("href")).toBe("#main-content");

    // 2. Main content container
    expect(screen.getByText("Dashboard Feed")).toBeDefined();

    // 3. Navigation links with real targets
    const homeLinks = screen.getAllByRole("link", { name: /home/i });
    expect(homeLinks.length).toBeGreaterThan(0);
    expect(homeLinks[0].getAttribute("href")).toBe("/dashboard");

    const exploreLinks = screen.getAllByRole("link", { name: /explore/i });
    expect(exploreLinks.length).toBeGreaterThan(0);
    expect(exploreLinks[0].getAttribute("href")).toBe("/explore");

    const reportLinks = screen.getAllByRole("link", { name: /report issue/i });
    expect(reportLinks.length).toBeGreaterThan(0);
    expect(reportLinks[0].getAttribute("href")).toBe("/create");

    // 4. User profile link (/u/test_citizen)
    const profileLinks = screen.getAllByRole("link", {
      name: /profile of test_citizen|logged in as test_citizen/i,
    });
    expect(profileLinks.length).toBeGreaterThan(0);
    expect(profileLinks[0].getAttribute("href")).toBe("/u/test_citizen");

    // 5. Active item has aria-current="page"
    const activeHome = homeLinks.find(
      (l) => l.getAttribute("aria-current") === "page"
    );
    expect(activeHome).toBeDefined();

    // 6. RightRail "Browse by state" top states
    expect(screen.getByText("Browse by state")).toBeDefined();
    expect(screen.getByText("Punjab")).toBeDefined();
    expect(screen.getByText("15")).toBeDefined();

    // 7. Footer
    expect(screen.getByText("© ExposeIt")).toBeDefined();
  });
});
