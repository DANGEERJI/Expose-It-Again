"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MessageSquare, Trash2, ChevronDown, ChevronUp, CornerDownRight } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { CommentComposer } from "./CommentComposer";
import { useDeleteComment } from "@/lib/hooks/useDeleteComment";
import { useReplies } from "@/lib/hooks/useReplies";
import { timeAgo, formatDateTime } from "@/lib/time";
import type { CommentResponse, UserMeResponse } from "@/lib/types";
import { cn } from "@/lib/cn";

export interface CommentItemProps {
  comment: CommentResponse;
  postId: string;
  currentUser?: UserMeResponse | null;
  depth?: number;
  replyingToName?: string;
}

export function CommentItem({
  comment,
  postId,
  currentUser,
  depth = 0,
  replyingToName,
}: CommentItemProps) {
  const [showReplyComposer, setShowReplyComposer] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const author = comment.authorUsername || comment.userName || "anonymous";
  const isAuthor = currentUser?.userName === author;

  const deleteCommentMutation = useDeleteComment(postId);
  const { data: replies, isLoading: loadingReplies } = useReplies(
    postId,
    comment.id,
    isExpanded
  );

  const handleDelete = () => {
    deleteCommentMutation.mutate(
      {
        commentId: comment.id,
        replyCount: comment.replyCount,
        parentCommentId: comment.parentCommentId,
      },
      {
        onSuccess: () => setDeleteConfirmOpen(false),
      }
    );
  };

  const deleteDialogDescription =
    comment.replyCount > 0
      ? `Delete this comment and its ${comment.replyCount} ${
          comment.replyCount === 1 ? "reply" : "replies"
        }? This cannot be undone.`
      : "Delete this comment? This cannot be undone.";

  // Visual nesting capped at 2 levels:
  // Root = depth 0 (no margin/indent)
  // All replies (depth >= 1) render at the exact same indent under the root's replies container (ml-6 md:ml-8 border-l border-line)
  // Deeper replies (depth >= 2) show the "↳ replying to @name" prefix without any additional indentation.
  const isRoot = depth === 0;

  return (
    <div
      data-testid="comment-item"
      data-depth={depth}
      className={cn(
        "group/comment relative py-3 transition-colors",
        isRoot ? "border-b border-line" : "pt-2 pb-2"
      )}
    >
      <div className="flex items-start gap-2.5">
        <Link href={`/u/${author}`} className="shrink-0 pt-0.5">
          <Avatar username={author} size={28} />
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <Link
              href={`/u/${author}`}
              className="font-medium text-fg hover:underline"
            >
              {author}
            </Link>

            <span className="text-fg-subtle select-none">·</span>

            <time
              title={formatDateTime(comment.createdAt)}
              className="text-fg-subtle"
            >
              {timeAgo(comment.createdAt)}
            </time>
          </div>

          {/* Comment Body */}
          <div className="mt-1 text-sm text-fg-muted whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed">
            {depth >= 1 && replyingToName && (
              <span className="inline-flex items-center gap-1 font-medium text-accent text-xs mr-1.5 select-none">
                <CornerDownRight className="w-3 h-3 inline" />
                @{replyingToName}
              </span>
            )}
            {comment.content}
          </div>

          {/* Comment Actions (muted row style) */}
          <div className="mt-2 -ml-2 flex items-center gap-1 text-xs text-fg-subtle">
            <button
              type="button"
              onClick={() => setShowReplyComposer((prev) => !prev)}
              className="h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-xs text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors cursor-pointer select-none"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Reply</span>
            </button>

            {isAuthor && (
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-xs text-fg-subtle hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer select-none"
                aria-label="Delete comment"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}

            {comment.replyCount > 0 && (
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-medium text-accent hover:bg-accent-soft transition-colors cursor-pointer select-none ml-auto"
              >
                {isExpanded ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Hide replies</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>
                      View {comment.replyCount}{" "}
                      {comment.replyCount === 1 ? "reply" : "replies"}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Inline Reply Composer */}
          {showReplyComposer && (
            <div className="mt-3">
              <CommentComposer
                postId={postId}
                parentCommentId={comment.id}
                replyingToAuthor={author}
                autoFocus
                onCancel={() => setShowReplyComposer(false)}
                onSuccess={() => {
                  setShowReplyComposer(false);
                  setIsExpanded(true); // Open replies so user sees their new reply
                }}
              />
            </div>
          )}

          {/* Expanded Replies Thread: only the root level introduces the single indent and border */}
          {isExpanded && (
            <div
              className={cn(
                "mt-2 space-y-1",
                isRoot
                  ? "ml-6 md:ml-8 pl-3 md:pl-4 border-l border-line"
                  : "ml-0 pl-0 border-0"
              )}
            >
              {loadingReplies ? (
                <div className="space-y-2 py-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="w-6 h-6 rounded-full" />
                    <Skeleton className="w-24 h-3 rounded-[--radius-control]" />
                  </div>
                  <Skeleton className="w-3/4 h-4 rounded-[--radius-control] ml-8" />
                </div>
              ) : replies && replies.length > 0 ? (
                replies.map((reply) => (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    postId={postId}
                    currentUser={currentUser}
                    depth={depth + 1}
                    replyingToName={author}
                  />
                ))
              ) : (
                <div className="text-xs text-fg-subtle py-1 italic">
                  No replies found.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete comment?"
        description={deleteDialogDescription}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteCommentMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
