"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { deleteComment } from "@/lib/api/comments";
import { queryKeys } from "@/lib/queryKeys";
import type {
  CommentResponse,
  PagedResponse,
  PostResponse,
} from "@/lib/types";

interface DeleteCommentVariables {
  commentId: string;
  replyCount?: number;
  parentCommentId?: string | null;
}

interface InfiniteCommentsData {
  pages: PagedResponse<CommentResponse>[];
  pageParams: unknown[];
}

interface InfiniteFeedData {
  pages: PagedResponse<PostResponse>[];
  pageParams: unknown[];
}

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ commentId }: DeleteCommentVariables) => {
      await deleteComment(postId, commentId);
      return commentId;
    },
    onSuccess: (_data, variables) => {
      const { commentId, replyCount = 0, parentCommentId } = variables;
      const totalRemoved = 1 + (replyCount > 0 ? replyCount : 0);

      // 1. Remove from root comments if root
      queryClient.setQueryData<InfiniteCommentsData>(
        queryKeys.comments(postId),
        (old) => {
          if (!old || !old.pages) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              content: page.content
                .filter((c) => c.id !== commentId)
                .map((c) =>
                  c.id === parentCommentId
                    ? { ...c, replyCount: Math.max(0, (c.replyCount || 0) - totalRemoved) }
                    : c
                ),
              totalElements: Math.max(
                0,
                page.totalElements - (parentCommentId ? 0 : 1)
              ),
            })),
          };
        }
      );

      // 2. Remove from replies if parentCommentId is known, or remove from any replies query
      if (parentCommentId) {
        queryClient.setQueryData<CommentResponse[]>(
          queryKeys.replies(parentCommentId),
          (old = []) => old.filter((c) => c.id !== commentId)
        );
      }
      queryClient.removeQueries({ queryKey: queryKeys.replies(commentId) });

      // 3. Update post commentCount locally
      queryClient.setQueryData<PostResponse>(
        queryKeys.post(postId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            commentCount: Math.max(0, (old.commentCount || 0) - totalRemoved),
          };
        }
      );

      // Also update feed & userPosts caches
      queryClient.setQueriesData<InfiniteFeedData>(
        { queryKey: ["feed"] },
        (old) => {
          if (!old || !old.pages) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              content: page.content.map((p) =>
                p.id === postId
                  ? {
                      ...p,
                      commentCount: Math.max(0, (p.commentCount || 0) - totalRemoved),
                    }
                  : p
              ),
            })),
          };
        }
      );

      queryClient.setQueriesData<InfiniteFeedData>(
        { queryKey: ["userPosts"] },
        (old) => {
          if (!old || !old.pages) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              content: page.content.map((p) =>
                p.id === postId
                  ? {
                      ...p,
                      commentCount: Math.max(0, (p.commentCount || 0) - totalRemoved),
                    }
                  : p
              ),
            })),
          };
        }
      );

      // 4. Invalidate post query after 1500 ms for eventual consistency
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      }, 1500);

      toast.success("Comment deleted");
    },
    onError: () => {
      toast.error("Could not delete comment. Please try again.");
    },
  });
}
