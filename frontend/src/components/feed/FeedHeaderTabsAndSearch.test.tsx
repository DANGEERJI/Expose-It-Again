import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { SearchInput } from "./SearchInput";
import { AppShell } from "../shell/AppShell";
import * as authHook from "@/lib/hooks/useCurrentUser";
import * as statesHook from "@/lib/hooks/useStatesSummary";
import type { UseQueryResult } from "@tanstack/react-query";
import type { UserMeResponse } from "@/lib/types";

const mockReplace = vi.fn();
const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    clear: vi.fn(),
  }),
}));

describe("Feed Header Tabs and Search Sharing (P7-06)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();

    vi.spyOn(authHook, "useCurrentUser").mockReturnValue({
      data: {
        id: "u1",
        userName: "tester",
        email: "test@example.com",
        state: "IN-DL",
        avatarSeed: "tester",
        postCount: 5,
        joinedAt: "2026-01-01T00:00:00Z",
        createdAt: "2026-01-01T00:00:00Z",
      },
      isLoading: false,
      isError: false,
    } as unknown as UseQueryResult<UserMeResponse, Error>);

    vi.spyOn(statesHook, "useStatesSummary").mockReturnValue({
      states: [],
      isError: false,
      countsByCode: {},
    } as unknown as ReturnType<typeof statesHook.useStatesSummary>);
  });

  it("SearchInput handles user input and debounces/triggers change", () => {
    const onChange = vi.fn();
    render(<SearchInput value="" onChange={onChange} placeholder="Search issues" />);

    const input = screen.getByPlaceholderText("Search issues");
    fireEvent.change(input, { target: { value: "drainage" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(onChange).toHaveBeenCalledWith("drainage");
  });

  it("RightRailSearch reads shared q query parameter and updates router", () => {
    mockSearchParams = new URLSearchParams("q=garbage&sort=relevance");
    render(
      <AppShell>
        <div>Content</div>
      </AppShell>
    );

    // Right rail search input should have initial value from shared q
    const railInputs = screen.getAllByPlaceholderText("Search issues");
    expect(railInputs.length).toBeGreaterThan(0);
    const railInput = railInputs[0] as HTMLInputElement;
    expect(railInput.value).toBe("garbage");

    // Clear search
    const clearBtn = screen.getByRole("button", { name: "Clear search" });
    fireEvent.click(clearBtn);

    // Expect replace called with q removed and sort set to latest
    expect(mockReplace).toHaveBeenCalledWith("/dashboard?sort=latest");
  });

  it("RightRailSearch sets sort=relevance on new query submission", () => {
    mockSearchParams = new URLSearchParams();
    render(
      <AppShell>
        <div>Content</div>
      </AppShell>
    );

    const railInput = screen.getAllByPlaceholderText("Search issues")[0];
    fireEvent.change(railInput, { target: { value: "water leak" } });
    fireEvent.keyDown(railInput, { key: "Enter", code: "Enter" });

    expect(mockReplace).toHaveBeenCalledWith("/dashboard?q=water+leak&sort=relevance");
  });
});
