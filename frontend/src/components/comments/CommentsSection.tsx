"use client";

import React, { useId } from "react";
import { MessageSquare, Loader2 } from "lucide-react";
import { CommentComposer } from "./CommentComposer";
import { CommentItem } from "./CommentItem";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { useComments } from "@/lib/hooks/useComments";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import type { CommentResponse } from "@/lib/types";

export interface CommentsSectionProps {
  postId: string;
  commentCount?: number;
}

export function CommentsSection({ postId, commentCount = 0 }: CommentsSectionProps) {
  const headingId = useId();
  const { data: currentUser } = useCurrentUser();
  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useComments(postId);

  const pages = data?.pages || [];
  const rootComments: CommentResponse[] = pages.flatMap((page) => page.content);
  const totalElements = pages[0]?.totalElements ?? commentCount;
  const remainingCount = Math.max(0, totalElements - rootComments.length);

  return (
    <section
      id="comments"
      aria-labelledby={headingId}
      className="pt-6 border-t border-line scroll-mt-20"
    >
      <div className="flex items-center justify-between mb-4">
        <h2 id={headingId} className="text-lg font-semibold text-fg">
          Comments {totalElements > 0 && <span className="text-fg-subtle text-base font-normal">({totalElements})</span>}
        </h2>
      </div>

      {/* Composer at top */}
      <div className="mb-6">
        <CommentComposer postId={postId} />
      </div>

      {/* Comments List */}
      <div className="space-y-1">
        {isLoading ? (
          <div className="space-y-4 py-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-3">
                <Skeleton className="w-7 h-7 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="w-32 h-4" />
                  <Skeleton className="w-full h-12" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="py-6 text-center text-sm text-danger space-y-2">
            <p>Could not load comments.</p>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : rootComments.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No comments yet"
            description="No comments yet. Start the discussion."
          />
        ) : (
          <>
            <div className="divide-y divide-line/40">
              {rootComments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  postId={postId}
                  currentUser={currentUser}
                  depth={0}
                />
              ))}
            </div>

            {hasNextPage && (
              <div className="pt-4 pb-2 text-center">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fetchNextPage()}
                  loading={isFetchingNextPage}
                  className="w-full sm:w-auto"
                >
                  {isFetchingNextPage
                    ? "Loading..."
                    : `Load more comments (${remainingCount})`}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
