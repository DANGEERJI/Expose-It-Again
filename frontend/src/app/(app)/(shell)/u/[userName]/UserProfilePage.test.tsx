import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import UserProfilePage from "./page";
import api from "@/lib/axios";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";

// Mock router and params
const mockPush = vi.fn();
let mockParams = { userName: "danger_user" };

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  useParams: () => mockParams,
}));

// Mock useCurrentUser
let mockCurrentUser: { userName: string; role: string } | null = {
  userName: "danger_user",
  role: "USER",
};

vi.mock("@/lib/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({
    data: mockCurrentUser,
    isLoading: false,
  }),
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("UserProfilePage (P6-04)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCurrentUser = { userName: "danger_user", role: "USER" };
    mockParams = { userName: "danger_user" };
  });

  it("renders own profile header with avatar, @username, joined date, issue count, and log out button", async () => {
    const mockProfile = {
      data: {
        userName: "danger_user",
        createdAt: "2026-10-29T05:08:04.100751Z",
        postCount: 3,
      },
    };
    const mockPosts = {
      data: {
        content: [
          {
            id: "post-1",
            title: "Pothole on Main Road",
            description: "Deep crater causing issues",
            latitude: 30.7,
            longitude: 76.5,
            state: "IN-PB",
            categories: ["INFRASTRUCTURE"],
            likes: 12,
            commentCount: 4,
            likedByMe: true,
            authorName: "danger_user",
            createdAt: "2026-10-29T05:13:40.609476Z",
          },
        ],
        number: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        last: true,
      },
    };

    vi.spyOn(api, "get").mockImplementation((url: string) => {
      if (url.includes("/posts")) {
        return Promise.resolve(mockPosts as unknown as AxiosResponse);
      }
      return Promise.resolve(mockProfile as unknown as AxiosResponse);
    });

    renderWithClient(<UserProfilePage />);

    // Header checks
    await waitFor(() => {
      expect(screen.getByText("@danger_user")).toBeDefined();
      expect(screen.getByText(/Joined October 2026/i)).toBeDefined();
      expect(screen.getByText(/3 issues reported/i)).toBeDefined();
    });

    // Own profile should display Log out button
    const logoutBtn = screen.getByRole("button", { name: /Log out/i });
    expect(logoutBtn).toBeDefined();

    // Issue post should be rendered
    expect(screen.getByText("Pothole on Main Road")).toBeDefined();
  });

  it("hides log out button when viewing another user profile", async () => {
    mockCurrentUser = { userName: "current_citizen", role: "USER" };
    mockParams = { userName: "other_citizen" };

    const mockProfile = {
      data: {
        userName: "other_citizen",
        createdAt: "2026-09-15T05:08:04.100751Z",
        postCount: 0,
      },
    };
    const mockPosts = {
      data: {
        content: [],
        number: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        last: true,
      },
    };

    vi.spyOn(api, "get").mockImplementation((url: string) => {
      if (url.includes("/posts")) return Promise.resolve(mockPosts as unknown as AxiosResponse);
      return Promise.resolve(mockProfile as unknown as AxiosResponse);
    });

    renderWithClient(<UserProfilePage />);

    await waitFor(() => {
      expect(screen.getByText("@other_citizen")).toBeDefined();
    });

    // Log out button should NOT be present
    expect(screen.queryByRole("button", { name: /Log out/i })).toBeNull();
  });

  it("handles log out action by calling auth/logout and redirecting to /login", async () => {
    const user = userEvent.setup();
    const mockProfile = {
      data: {
        userName: "danger_user",
        createdAt: "2026-10-29T05:08:04.100751Z",
        postCount: 0,
      },
    };
    const mockPosts = {
      data: {
        content: [],
        number: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        last: true,
      },
    };

    vi.spyOn(api, "get").mockImplementation((url: string) => {
      if (url.includes("/posts")) return Promise.resolve(mockPosts as unknown as AxiosResponse);
      return Promise.resolve(mockProfile as unknown as AxiosResponse);
    });
    vi.spyOn(api, "post").mockResolvedValueOnce({ data: {} } as unknown as AxiosResponse);

    renderWithClient(<UserProfilePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Log out/i })).toBeDefined();
    });

    const logoutBtn = screen.getByRole("button", { name: /Log out/i });
    await user.click(logoutBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/auth/logout");
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });

  it("shows friendly 'User not found' empty state for 404 response", async () => {
    const axiosError = new AxiosError("Not Found");
    axiosError.response = {
      status: 404,
      statusText: "Not Found",
      headers: {},
      config: {} as unknown as InternalAxiosRequestConfig,
      data: { message: "User not found: ghost_user" },
    };

    vi.spyOn(api, "get").mockRejectedValue(axiosError);

    mockParams = { userName: "ghost_user" };
    renderWithClient(<UserProfilePage />);

    await waitFor(() => {
      expect(screen.getByText("User not found")).toBeDefined();
      expect(screen.getByText(/The user @ghost_user does not exist/i)).toBeDefined();
    });
  });
});
