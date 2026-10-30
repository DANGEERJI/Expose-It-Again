"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { getRootComments } from "@/lib/api/comments";
import { queryKeys } from "@/lib/queryKeys";
import type { CommentResponse, PagedResponse } from "@/lib/types";

export function useComments(postId: string) {
  return useInfiniteQuery<PagedResponse<CommentResponse>>({
    queryKey: queryKeys.comments(postId),
    queryFn: ({ pageParam = 0 }) =>
      getRootComments(postId, pageParam as number, 10),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: Boolean(postId),
  });
}
