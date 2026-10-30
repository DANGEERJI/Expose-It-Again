import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PostDetailPage from "./page";
import * as postsApi from "@/lib/api/posts";
import * as authApi from "@/lib/api/auth";
import type { PostResponse } from "@/lib/types";

vi.mock("@/lib/api/posts");
vi.mock("@/lib/api/auth");
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "post-test-404" }),
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
  }),
}));
vi.mock("@/components/map/leaflet/LocationMiniMap", () => ({
  LocationMiniMap: () => <div data-testid="mini-map">Mini Map Mock</div>,
}));

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 1000 * 60 },
      mutations: { retry: false },
    },
  });
}

function renderWithClient(ui: React.ReactElement, client = createTestQueryClient()) {
  return {
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
    client,
  };
}

describe("P5-06 PostDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("handles 404 error with friendly 'Issue not found' empty state", async () => {
    const error404 = {
      isAxiosError: true,
      response: {
        status: 404,
        data: { message: "Post not found: post-test-404" },
      },
    };
    vi.mocked(postsApi.getPostById).mockRejectedValue(error404);
    vi.mocked(authApi.getCurrentUser).mockResolvedValue({
      userName: "visitor",
      role: "USER",
    });

    renderWithClient(<PostDetailPage />);

    await waitFor(() => {
      expect(screen.getByText("Issue not found")).toBeDefined();
      expect(
        screen.getByText("This issue does not exist or may have been deleted.")
      ).toBeDefined();
      expect(screen.getByRole("button", { name: "Back to Home" })).toBeDefined();
    });
  });

  it("shows more actions delete dropdown only for post author", async () => {
    const mockPost = {
      id: "post-test-404",
      title: "Broken street light",
      description: "Street light flickering all night",
      authorName: "original_author",
      categories: ["INFRASTRUCTURE"] as const,
      latitude: 30.7333,
      longitude: 76.7794,
      likes: 5,
      commentCount: 0,
      likedByMe: false,
      createdAt: new Date().toISOString(),
    };

    vi.mocked(postsApi.getPostById).mockResolvedValue(
      mockPost as unknown as PostResponse
    );
    // User is the author
    vi.mocked(authApi.getCurrentUser).mockResolvedValue({
      userName: "original_author",
      role: "USER",
    });

    const { unmount } = renderWithClient(<PostDetailPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "More actions" })).toBeDefined();
    });
    unmount();

    // Another user visits
    vi.mocked(authApi.getCurrentUser).mockResolvedValue({
      userName: "other_user",
      role: "USER",
    });

    renderWithClient(<PostDetailPage />);
    await waitFor(() => {
      expect(screen.getByText("Broken street light")).toBeDefined();
      expect(screen.queryByRole("button", { name: "More actions" })).toBeNull();
    });
  });

  it("upvoting on detail page updates feed cache", async () => {
    const mockPost = {
      id: "post-test-404",
      title: "Broken street light",
      description: "Street light flickering",
      authorName: "author1",
      categories: ["INFRASTRUCTURE"] as const,
      latitude: 30.7333,
      longitude: 76.7794,
      likes: 5,
      commentCount: 0,
      likedByMe: false,
      createdAt: new Date().toISOString(),
    };

    vi.mocked(postsApi.getPostById).mockResolvedValue(
      mockPost as unknown as PostResponse
    );
    vi.mocked(postsApi.upvotePost).mockResolvedValue(
      undefined as unknown as void
    );
    vi.mocked(authApi.getCurrentUser).mockResolvedValue({
      userName: "visitor",
      role: "USER",
    });

    const client = createTestQueryClient();
    // Seed feed cache with the post
    client.setQueryData(["feed", ""], {
      pageParams: [0],
      pages: [
        {
          content: [{ ...mockPost }],
          number: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          last: true,
        },
      ],
    });

    renderWithClient(<PostDetailPage />, client);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Upvote" })).toBeDefined();
    });

    const upvoteBtn = screen.getByRole("button", { name: "Upvote" });
    fireEvent.click(upvoteBtn);

    // Assert feed cache was updated optimistically
    await waitFor(() => {
      const feedData = client.getQueryData<{
        pages: { content: PostResponse[] }[];
      }>(["feed", ""]);
      expect(feedData?.pages[0]?.content[0]?.likedByMe).toBe(true);
      expect(feedData?.pages[0]?.content[0]?.likes).toBe(6);
    });
  });
});
