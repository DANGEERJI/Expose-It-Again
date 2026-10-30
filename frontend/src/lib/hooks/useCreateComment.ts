"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createComment } from "@/lib/api/comments";
import { queryKeys } from "@/lib/queryKeys";
import type {
  CommentResponse,
  CommentCreateRequest,
  PagedResponse,
  PostResponse,
} from "@/lib/types";

interface InfiniteCommentsData {
  pages: PagedResponse<CommentResponse>[];
  pageParams: unknown[];
}

interface InfiniteFeedData {
  pages: PagedResponse<PostResponse>[];
  pageParams: unknown[];
}

export function useCreateComment(postId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CommentCreateRequest) => {
      return await createComment(postId, payload);
    },
    onSuccess: (newComment, variables) => {
      const parentId = variables.parentCommentId;

      if (!parentId) {
        // 1. Root comment: add to comments cache (de-duplicate by id)
        queryClient.setQueryData<InfiniteCommentsData>(
          queryKeys.comments(postId),
          (old) => {
            if (!old || !old.pages || old.pages.length === 0) {
              return {
                pageParams: [0],
                pages: [
                  {
                    content: [newComment],
                    number: 0,
                    size: 10,
                    totalElements: 1,
                    totalPages: 1,
                    last: true,
                  },
                ],
              };
            }

            const exists = old.pages.some((page) =>
              page.content.some((c) => c.id === newComment.id)
            );
            if (exists) return old;

            const firstPage = old.pages[0];
            const updatedFirstPage = {
              ...firstPage,
              content: [newComment, ...firstPage.content],
              totalElements: firstPage.totalElements + 1,
            };

            return {
              ...old,
              pages: [updatedFirstPage, ...old.pages.slice(1)],
            };
          }
        );
      } else {
        // 2. Reply: add to replies cache for parentId
        queryClient.setQueryData<CommentResponse[]>(
          queryKeys.replies(parentId),
          (old = []) => {
            if (old.some((c) => c.id === newComment.id)) return old;
            return [...old, newComment];
          }
        );

        // Update replyCount on parent in root comments list
        queryClient.setQueryData<InfiniteCommentsData>(
          queryKeys.comments(postId),
          (old) => {
            if (!old || !old.pages) return old;
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                content: page.content.map((c) =>
                  c.id === parentId
                    ? { ...c, replyCount: (c.replyCount || 0) + 1 }
                    : c
                ),
              })),
            };
          }
        );
      }

      // 3. Update post commentCount locally
      queryClient.setQueryData<PostResponse>(
        queryKeys.post(postId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            commentCount: (old.commentCount || 0) + 1,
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
                  ? { ...p, commentCount: (p.commentCount || 0) + 1 }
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
                  ? { ...p, commentCount: (p.commentCount || 0) + 1 }
                  : p
              ),
            })),
          };
        }
      );

      // 4. Invalidate post after 1500 ms for server eventual consistency
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      }, 1500);
    },
  });
}
