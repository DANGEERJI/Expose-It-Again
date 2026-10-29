import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { toast } from "sonner";
import { useUpvote } from "./useUpvote";
import * as postsApi from "@/lib/api/posts";
import type { PostResponse, PagedResponse } from "@/lib/types";

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("@/lib/api/posts", () => ({
  upvotePost: vi.fn(),
  removeUpvote: vi.fn(),
}));

const mockPost1: PostResponse = {
  id: "p1",
  title: "Issue 1",
  description: "Description 1",
  latitude: 30,
  longitude: 76,
  categories: [],
  likes: 5,
  commentCount: 0,
  likedByMe: false,
  createdAt: new Date().toISOString(),
};

const mockPost2: PostResponse = {
  id: "p2",
  title: "Issue 2",
  description: "Description 2",
  latitude: 30,
  longitude: 76,
  categories: [],
  likes: 10,
  commentCount: 2,
  likedByMe: true,
  createdAt: new Date().toISOString(),
};

describe("useUpvote hook optimistic updates and error rollback", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });

    // Populate cache with multi-page feed
    const initialFeed = {
      pages: [
        {
          content: [{ ...mockPost1 }],
          number: 0,
          size: 1,
          totalElements: 2,
          totalPages: 2,
          last: false,
        },
        {
          content: [{ ...mockPost2 }],
          number: 1,
          size: 1,
          totalElements: 2,
          totalPages: 2,
          last: true,
        },
      ],
      pageParams: [0, 1],
    };

    queryClient.setQueryData(["feed", ""], initialFeed);
    queryClient.setQueryData(["post", "p1"], { ...mockPost1 });
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  it("optimistically updates likes and likedByMe across cached feed and post detail", async () => {
    vi.mocked(postsApi.upvotePost).mockResolvedValue(undefined);

    const { result } = renderHook(() => useUpvote("p1", false), { wrapper });

    act(() => {
      result.current.mutate(false);
    });

    // Check feed cache (optimistic update)
    await waitFor(() => {
      const feedData = queryClient.getQueryData<{
        pages: PagedResponse<PostResponse>[];
      }>(["feed", ""]);
      expect(feedData?.pages[0].content[0].likedByMe).toBe(true);
      expect(feedData?.pages[0].content[0].likes).toBe(6);
    });

    // Check post detail cache
    const postData = queryClient.getQueryData<PostResponse>(["post", "p1"]);
    expect(postData?.likedByMe).toBe(true);
    expect(postData?.likes).toBe(6);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("rolls back optimistic update and shows 'Slow down a little' toast on 429 error", async () => {
    const rateLimitError = {
      isAxiosError: true,
      response: { status: 429 },
    };
    vi.mocked(postsApi.upvotePost).mockRejectedValue(rateLimitError);

    const { result } = renderHook(() => useUpvote("p1", false), { wrapper });

    act(() => {
      result.current.mutate(false);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    // Assert cache rolled back to original values
    const feedData = queryClient.getQueryData<{
      pages: PagedResponse<PostResponse>[];
    }>(["feed", ""]);
    expect(feedData?.pages[0].content[0].likedByMe).toBe(false);
    expect(feedData?.pages[0].content[0].likes).toBe(5);

    const postData = queryClient.getQueryData<PostResponse>(["post", "p1"]);
    expect(postData?.likedByMe).toBe(false);
    expect(postData?.likes).toBe(5);

    // Assert toast called with "Slow down a little"
    expect(toast.error).toHaveBeenCalledWith("Slow down a little");
  });
});
