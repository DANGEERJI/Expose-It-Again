"use client";

import { useQuery } from "@tanstack/react-query";
import { getPostById } from "@/lib/api/posts";
import { queryKeys } from "@/lib/queryKeys";
import type { PostResponse } from "@/lib/types";

export function usePost(id: string) {
  return useQuery<PostResponse>({
    queryKey: queryKeys.post(id),
    queryFn: () => getPostById(id),
    enabled: Boolean(id),
  });
}
