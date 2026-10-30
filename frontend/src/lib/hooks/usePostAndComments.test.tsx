import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { usePost } from "./usePost";
import { useComments } from "./useComments";
import { useCreateComment } from "./useCreateComment";
import { useDeleteComment } from "./useDeleteComment";
import * as postsApi from "@/lib/api/posts";
import * as commentsApi from "@/lib/api/comments";
import { queryKeys } from "@/lib/queryKeys";
import type { PostResponse, PagedResponse, CommentResponse } from "@/lib/types";

vi.mock("@/lib/api/posts");
vi.mock("@/lib/api/comments");
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 1000 * 60 },
      mutations: { retry: false },
    },
  });
}

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("P5-02 Data Hooks", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = createTestQueryClient();
  });

  describe("usePost", () => {
    it("fetches post detail successfully", async () => {
      const mockPost = {
        id: "post-123",
        title: "Pothole in Sector 17",
        description: "Large crater near roundabout",
        categories: ["INFRASTRUCTURE"] as const,
        latitude: 30.7333,
        longitude: 76.7794,
        likes: 12,
        commentCount: 3,
        likedByMe: false,
        createdAt: new Date().toISOString(),
      };

      vi.mocked(postsApi.getPostById).mockResolvedValue(
        mockPost as unknown as PostResponse
      );

      const { result } = renderHook(() => usePost("post-123"), {
        wrapper: createWrapper(queryClient),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.title).toBe("Pothole in Sector 17");
      expect(postsApi.getPostById).toHaveBeenCalledWith("post-123");
    });
  });

  describe("useComments", () => {
    it("fetches root comments with page size 10", async () => {
      const mockPaged = {
        content: [
          {
            id: "c-1",
            content: "Fix this soon!",
            replyCount: 0,
            createdAt: new Date().toISOString(),
          },
        ],
        number: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        last: true,
      };

      vi.mocked(commentsApi.getRootComments).mockResolvedValue(
        mockPaged as unknown as PagedResponse<CommentResponse>
      );

      const { result } = renderHook(() => useComments("post-123"), {
        wrapper: createWrapper(queryClient),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.pages[0].content).toHaveLength(1);
      expect(commentsApi.getRootComments).toHaveBeenCalledWith("post-123", 0, 10);
    });
  });

  describe("useCreateComment & useDeleteComment cache synchronization", () => {
    it("adds root comment and increments post commentCount", async () => {
      // Seed initial post and comments cache
      queryClient.setQueryData(queryKeys.post("post-123"), {
        id: "post-123",
        commentCount: 2,
      });
      queryClient.setQueryData(queryKeys.comments("post-123"), {
        pageParams: [0],
        pages: [
          {
            content: [{ id: "c-old", content: "Old comment" }],
            number: 0,
            size: 10,
            totalElements: 1,
            totalPages: 1,
            last: true,
          },
        ],
      });

      const newComment = {
        id: "c-new",
        content: "New root comment",
        replyCount: 0,
        createdAt: new Date().toISOString(),
      };
      vi.mocked(commentsApi.createComment).mockResolvedValue(
        newComment as unknown as CommentResponse
      );

      const { result } = renderHook(() => useCreateComment("post-123"), {
        wrapper: createWrapper(queryClient),
      });

      await act(async () => {
        await result.current.mutateAsync({ content: "New root comment" });
      });

      // Assert post commentCount incremented
      const updatedPost = queryClient.getQueryData<PostResponse>(
        queryKeys.post("post-123")
      );
      expect(updatedPost?.commentCount).toBe(3);

      // Assert comments cache updated with newComment at head
      const updatedComments = queryClient.getQueryData<{
        pages: { content: CommentResponse[] }[];
      }>(queryKeys.comments("post-123"));
      expect(updatedComments?.pages[0].content[0].id).toBe("c-new");
      expect(updatedComments?.pages[0].content).toHaveLength(2);
    });

    it("deletes comment and decrements post commentCount by 1 + replyCount", async () => {
      queryClient.setQueryData(queryKeys.post("post-123"), {
        id: "post-123",
        commentCount: 5,
      });
      queryClient.setQueryData(queryKeys.comments("post-123"), {
        pageParams: [0],
        pages: [
          {
            content: [
              { id: "c-to-delete", content: "To delete", replyCount: 2 },
              { id: "c-keep", content: "Keep me", replyCount: 0 },
            ],
            number: 0,
            size: 10,
            totalElements: 2,
            totalPages: 1,
            last: true,
          },
        ],
      });

      vi.mocked(commentsApi.deleteComment).mockResolvedValue(
        undefined as unknown as void
      );

      const { result } = renderHook(() => useDeleteComment("post-123"), {
        wrapper: createWrapper(queryClient),
      });

      await act(async () => {
        await result.current.mutateAsync({
          commentId: "c-to-delete",
          replyCount: 2,
        });
      });

      // Total removed = 1 + 2 = 3. 5 - 3 = 2
      const updatedPost = queryClient.getQueryData<PostResponse>(
        queryKeys.post("post-123")
      );
      expect(updatedPost?.commentCount).toBe(2);

      const updatedComments = queryClient.getQueryData<{
        pages: { content: CommentResponse[] }[];
      }>(queryKeys.comments("post-123"));
      expect(updatedComments?.pages[0].content).toHaveLength(1);
      expect(updatedComments?.pages[0].content[0].id).toBe("c-keep");
    });
  });
});
