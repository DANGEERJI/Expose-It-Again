"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { getCurrentUser } from "@/lib/api/auth";
import type { UserMeResponse } from "@/lib/types";

export function useCurrentUser() {
  return useQuery<UserMeResponse, Error>({
    queryKey: queryKeys.me,
    queryFn: getCurrentUser,
    staleTime: Infinity,
    retry: false, // Don't retry on auth failures
  });
}

