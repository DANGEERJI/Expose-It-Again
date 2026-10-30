"use client";

import { useQuery } from "@tanstack/react-query";
import { getReplies } from "@/lib/api/comments";
import { queryKeys } from "@/lib/queryKeys";
import type { CommentResponse } from "@/lib/types";

export function useReplies(postId: string, commentId: string, enabled = true) {
  return useQuery<CommentResponse[]>({
    queryKey: queryKeys.replies(commentId),
    queryFn: () => getReplies(postId, commentId),
    enabled: Boolean(postId) && Boolean(commentId) && enabled,
  });
}
