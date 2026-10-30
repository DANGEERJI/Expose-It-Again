"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deletePost } from "@/lib/api/posts";
import type { PostResponse, PagedResponse } from "@/lib/types";

interface InfiniteFeedData {
  pages: PagedResponse<PostResponse>[];
  pageParams: unknown[];
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (postId: string) => {
      await deletePost(postId);
      return postId;
    },
    onSuccess: (postId) => {
      // 1. Remove individual post query
      queryClient.removeQueries({ queryKey: ["post", postId] });

      // 2. Remove post from all cached feed pages
      queryClient.setQueriesData<InfiniteFeedData>(
        { queryKey: ["feed"] },
        (old) => {
          if (!old || !old.pages) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              content: page.content.filter((p) => p.id !== postId),
              totalElements: Math.max(0, page.totalElements - 1),
            })),
          };
        }
      );

      // 3. Remove post from user posts cache
      queryClient.setQueriesData<InfiniteFeedData>(
        { queryKey: ["userPosts"] },
        (old) => {
          if (!old || !old.pages) return old;
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              content: page.content.filter((p) => p.id !== postId),
              totalElements: Math.max(0, page.totalElements - 1),
            })),
          };
        }
      );

      toast.success("Issue deleted");
      router.push("/dashboard");
    },
    onError: () => {
      toast.error("Could not delete issue. Please try again.");
    },
  });
}
