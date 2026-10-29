"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { toast } from "sonner";
import { upvotePost, removeUpvote } from "@/lib/api/posts";
import type { PostResponse, PagedResponse } from "@/lib/types";

interface InfiniteFeedData {
  pages: PagedResponse<PostResponse>[];
  pageParams: unknown[];
}

export function useUpvote(postId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (currentlyLiked: boolean) => {
      if (currentlyLiked) {
        await removeUpvote(postId);
      } else {
        await upvotePost(postId);
      }
    },
    onMutate: async (currentlyLiked: boolean) => {
      // 1. Cancel ongoing queries that might overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: ["feed"] });
      await queryClient.cancelQueries({ queryKey: ["post", postId] });
      await queryClient.cancelQueries({ queryKey: ["userPosts"] });

      // 2. Snapshot previous data for rollback
      const feedSnapshots = queryClient.getQueriesData<InfiniteFeedData>({
        queryKey: ["feed"],
      });
      const postSnapshot = queryClient.getQueryData<PostResponse>(["post", postId]);
      const userPostsSnapshots = queryClient.getQueriesData<InfiniteFeedData>({
        queryKey: ["userPosts"],
      });

      const nextLikedByMe = !currentlyLiked;
      const countDiff = nextLikedByMe ? 1 : -1;

      // 3. Optimistically update all cached feed queries
      queryClient.setQueriesData<InfiniteFeedData | PagedResponse<PostResponse>>(
        { queryKey: ["feed"] },
        (old) => {
          if (!old) return old;
          // Infinite query structure
          if ("pages" in old && Array.isArray(old.pages)) {
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                content: page.content.map((p) =>
                  p.id === postId
                    ? {
                        ...p,
                        likedByMe: nextLikedByMe,
                        likes: Math.max(0, p.likes + countDiff),
                      }
                    : p
                ),
              })),
            };
          }
          // Normal paged response structure
          if ("content" in old && Array.isArray(old.content)) {
            return {
              ...old,
              content: old.content.map((p) =>
                p.id === postId
                  ? {
                      ...p,
                      likedByMe: nextLikedByMe,
                      likes: Math.max(0, p.likes + countDiff),
                    }
                  : p
              ),
            };
          }
          return old;
        }
      );

      // 4. Optimistically update individual post detail
      if (postSnapshot) {
        queryClient.setQueryData<PostResponse>(["post", postId], {
          ...postSnapshot,
          likedByMe: nextLikedByMe,
          likes: Math.max(0, postSnapshot.likes + countDiff),
        });
      }

      // 5. Optimistically update user posts
      queryClient.setQueriesData<InfiniteFeedData | PagedResponse<PostResponse>>(
        { queryKey: ["userPosts"] },
        (old) => {
          if (!old) return old;
          if ("pages" in old && Array.isArray(old.pages)) {
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                content: page.content.map((p) =>
                  p.id === postId
                    ? {
                        ...p,
                        likedByMe: nextLikedByMe,
                        likes: Math.max(0, p.likes + countDiff),
                      }
                    : p
                ),
              })),
            };
          }
          return old;
        }
      );

      return { feedSnapshots, postSnapshot, userPostsSnapshots };
    },
    onError: (err, _variables, context) => {
      // Rollback cache
      if (context?.feedSnapshots) {
        for (const [key, data] of context.feedSnapshots) {
          queryClient.setQueryData(key, data);
        }
      }
      if (context?.postSnapshot) {
        queryClient.setQueryData(["post", postId], context.postSnapshot);
      }
      if (context?.userPostsSnapshots) {
        for (const [key, data] of context.userPostsSnapshots) {
          queryClient.setQueryData(key, data);
        }
      }

      // Check for rate limit (429)
      if (axios.isAxiosError(err) && err.response?.status === 429) {
        toast.error("Slow down a little");
      } else {
        toast.error("Could not update upvote. Please try again.");
      }
    },
    onSettled: () => {
      // Intentionally does nothing (counts converge on the next natural refetch)
    },
  });
}
