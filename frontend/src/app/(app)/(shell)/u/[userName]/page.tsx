"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { PostCard } from "@/components/feed/PostCard";
import { PostCardSkeleton } from "@/components/feed/PostCardSkeleton";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { formatMonthYear } from "@/lib/time";
import api from "@/lib/axios";
import type { UserProfileResponse, PagedResponse, PostResponse } from "@/lib/types";
import {
  Calendar,
  FileText,
  LogOut,
  UserX,
  Loader2,
} from "lucide-react";

export default function UserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const userName = decodeURIComponent(String(params?.userName || ""));
  const { data: currentUser } = useCurrentUser();

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Fetch user profile
  const {
    data: profile,
    isLoading: isProfileLoading,
    isError: isProfileError,
    error: profileError,
  } = useQuery({
    queryKey: ["user-profile", userName],
    queryFn: async () => {
      const res = await api.get<UserProfileResponse>(
        `/users/${encodeURIComponent(userName)}`
      );
      return res.data;
    },
    enabled: !!userName,
    retry: (failureCount, err) => {
      if (err instanceof AxiosError && err.response?.status === 404) {
        return false;
      }
      return failureCount < 2;
    },
  });

  // Fetch infinite list of user's posts
  const {
    data: postsData,
    isLoading: isPostsLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["user-posts", userName],
    queryFn: async ({ pageParam = 0 }) => {
      const res = await api.get<PagedResponse<PostResponse>>(
        `/users/${encodeURIComponent(userName)}/posts`,
        {
          params: {
            page: pageParam,
            size: 10,
          },
        }
      );
      return res.data;
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      if (lastPage.last || lastPage.number + 1 >= lastPage.totalPages) {
        return undefined;
      }
      return lastPage.number + 1;
    },
    enabled: !!userName,
  });

  const isOwnProfile =
    currentUser?.userName &&
    userName &&
    currentUser.userName.toLowerCase() === userName.toLowerCase();

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore logout errors
    } finally {
      queryClient.clear();
      router.push("/login");
    }
  };

  // Unknown user (404)
  if (
    isProfileError &&
    profileError instanceof AxiosError &&
    profileError.response?.status === 404
  ) {
    return (
      <div className="w-full max-w-[48rem] mx-auto px-4 py-12 flex justify-center">
        <EmptyState
          icon={UserX}
          title="User not found"
          description={`The user @${userName} does not exist or may have been removed.`}
          actionLabel="Back to Home"
          onAction={() => router.push("/dashboard")}
        />
      </div>
    );
  }

  const allPosts = postsData?.pages.flatMap((page) => page.content) || [];

  return (
    <div className="w-full max-w-[min(100%,clamp(34rem,46vw,56rem))] mx-auto px-3 sm:px-6 py-4 md:py-6 flex flex-col gap-6">
      {/* Profile Header */}
      <div className="p-6 rounded-[--radius-card] bg-surface-2 border border-line">
        {isProfileLoading ? (
          <div className="flex items-center gap-5">
            <Skeleton className="w-[4.5rem] h-[4.5rem] rounded-full shrink-0" />
            <div className="flex flex-col gap-2 flex-1">
              <Skeleton className="h-6 w-36 rounded-[--radius-btn]" />
              <Skeleton className="h-4 w-48 rounded-[--radius-btn]" />
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <Avatar
                username={profile?.userName || userName}
                size={72}
                className="w-[4.5rem] h-[4.5rem] text-2xl font-semibold shrink-0"
              />
              <div className="flex flex-col gap-1">
                <h1 className="text-xl font-semibold tracking-tight text-fg">
                  @{profile?.userName || userName}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
                  {profile?.createdAt && (
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-fg-subtle" />
                      Joined {formatMonthYear(profile.createdAt)}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-fg-subtle" />
                    {profile?.postCount ?? allPosts.length}{" "}
                    {(profile?.postCount ?? allPosts.length) === 1
                      ? "issue"
                      : "issues"}{" "}
                    reported
                  </span>
                </div>
              </div>
            </div>

            {/* Own profile Log out button */}
            {isOwnProfile && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="self-start sm:self-center gap-2 text-danger hover:text-danger hover:border-danger/40"
              >
                {isLoggingOut ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogOut className="w-4 h-4" />
                )}
                <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Issues Section */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base font-semibold text-fg">Reported Issues</h2>
          {profile && (
            <span className="text-xs text-fg-muted">
              {profile.postCount} total
            </span>
          )}
        </div>

        {isPostsLoading ? (
          <div className="flex flex-col gap-3 sm:gap-4">
            <PostCardSkeleton />
            <PostCardSkeleton />
          </div>
        ) : allPosts.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No issues reported yet"
            description={
              isOwnProfile
                ? "You haven't reported any civic issues yet. Report an issue to bring attention to infrastructure or community needs."
                : `@${userName} hasn't reported any civic issues yet.`
            }
            actionLabel={isOwnProfile ? "Report an issue" : undefined}
            onAction={isOwnProfile ? () => router.push("/create") : undefined}
          />
        ) : (
          <div className="flex flex-col gap-3 sm:gap-4">
            {allPosts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}

            {/* Load more button */}
            {hasNextPage && (
              <div className="py-4 flex justify-center">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="gap-2 min-w-[10rem]"
                >
                  {isFetchingNextPage ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-accent" />
                      Loading more...
                    </>
                  ) : (
                    "Load more issues"
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
