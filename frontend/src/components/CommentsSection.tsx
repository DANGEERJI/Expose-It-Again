"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import api from "../lib/axios";
import { AxiosError } from "axios";

export interface CommentItem {
  id: string;
  content: string;
  authorUsername: string;
  parentCommentId: string | null;
  depth: number;
  createdAt: string;
  replies?: CommentItem[];
}

interface PageResponse<T> {
  content: T[];
  number: number;
  totalPages: number;
  totalElements: number;
  last: boolean;
}

interface CommentsSectionProps {
  postId: string;
  currentUsername: string;
  onToast: (msg: string, kind?: "ok" | "err") => void;
}

function timeAgo(dateString?: string) {
  if (!dateString) return "";
  const diff = Date.now() - new Date(dateString).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface CommentNodeProps {
  comment: CommentItem;
  postId: string;
  currentUsername: string;
  onDelete: (commentId: string) => Promise<void>;
  onReplyAdded: (parentCommentId: string, newReply: CommentItem) => void;
  onToast: (msg: string, kind?: "ok" | "err") => void;
}

function CommentNode({
  comment,
  postId,
  currentUsername,
  onDelete,
  onReplyAdded,
  onToast,
}: CommentNodeProps) {
  const [replies, setReplies] = useState<CommentItem[]>(comment.replies || []);
  const [showReplies, setShowReplies] = useState(false);
  const [repliesLoaded, setRepliesLoaded] = useState(false);
  const [loadingReplies, setLoadingReplies] = useState(false);

  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isOwner =
    Boolean(currentUsername) &&
    comment.authorUsername.toLowerCase() === currentUsername.toLowerCase();

  const loadReplies = async () => {
    if (repliesLoaded) {
      setShowReplies(!showReplies);
      return;
    }

    setLoadingReplies(true);
    try {
      const { data } = await api.get<CommentItem[]>(
        `/posts/${postId}/comments/${comment.id}/replies`
      );
      setReplies(data);
      setRepliesLoaded(true);
      setShowReplies(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load replies";
      onToast(msg, "err");
    } finally {
      setLoadingReplies(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || submittingReply) return;

    setSubmittingReply(true);
    const content = replyText.trim();

    try {
      const { data } = await api.post<CommentItem>(
        `/posts/${postId}/comments`,
        {
          content,
          parentCommentId: comment.id,
        }
      );

      setReplyText("");
      setShowReplyBox(false);

      // Add to local replies state and expand
      setReplies((prev) => [...prev, data]);
      setRepliesLoaded(true);
      setShowReplies(true);
      onReplyAdded(comment.id, data);
      onToast("Reply posted", "ok");
    } catch (err: unknown) {
      if (err instanceof AxiosError && err.response?.status === 429) {
        onToast("Rate limit: Please wait 2 seconds before replying", "err");
      } else {
        const msg =
          err instanceof AxiosError
            ? err.response?.data?.message || err.message
            : "Failed to post reply";
        onToast(msg, "err");
      }
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    const confirmed = window.confirm(
      "Delete this comment? Replies to it will be deleted too."
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      await onDelete(comment.id);
    } finally {
      setDeleting(false);
    }
  };

  const handleChildDelete = async (childId: string) => {
    await onDelete(childId);
    setReplies((prev) => prev.filter((r) => r.id !== childId));
  };

  const handleChildReplyAdded = (parentId: string, newReply: CommentItem) => {
    setReplies((prev) =>
      prev.map((r) =>
        r.id === parentId
          ? { ...r, replies: [...(r.replies || []), newReply] }
          : r
      )
    );
  };

  // Indentation capped at depth 5
  const visualDepth = Math.min(comment.depth || 0, 5);

  return (
    <div
      className={`relative mt-2.5 transition-all ${
        visualDepth > 0 ? "ml-4 sm:ml-6 pl-3 border-l-2 border-indigo-100" : ""
      }`}
    >
      <div className="bg-gray-50/80 hover:bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs text-gray-800">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-900 bg-white px-2 py-0.5 rounded-md border border-gray-200 shadow-2xs">
              @{comment.authorUsername}
            </span>
            {comment.depth > 0 && (
              <span className="text-[10px] text-gray-400 font-mono">
                depth {comment.depth}
              </span>
            )}
            <span className="text-gray-400 text-[11px]">
              {timeAgo(comment.createdAt)}
            </span>
          </div>

          {isOwner && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="text-red-500 hover:text-red-700 text-[11px] font-medium transition disabled:opacity-50"
              title="Delete comment"
            >
              {deleting ? "Deleting…" : "Delete"}
            </button>
          )}
        </div>

        <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
          {comment.content}
        </p>

        <div className="flex items-center gap-4 mt-2 pt-1 border-t border-gray-100/60 text-xs">
          <button
            onClick={() => setShowReplyBox((v) => !v)}
            className="text-indigo-600 font-medium hover:underline flex items-center gap-1"
          >
            <span>💬</span> {showReplyBox ? "Cancel" : "Reply"}
          </button>

          <button
            onClick={loadReplies}
            disabled={loadingReplies}
            className="text-gray-500 hover:text-indigo-600 font-medium transition flex items-center gap-1"
          >
            {loadingReplies
              ? "Loading replies…"
              : showReplies
              ? "Hide replies"
              : replies.length > 0
              ? `View ${replies.length} repl${replies.length === 1 ? "y" : "ies"}`
              : "View replies"}
          </button>
        </div>
      </div>

      {showReplyBox && (
        <form
          onSubmit={handleSendReply}
          className="mt-2 ml-3 flex flex-col gap-2 p-2.5 bg-white border border-indigo-200 rounded-xl shadow-xs"
        >
          <textarea
            required
            maxLength={2000}
            rows={2}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={`Replying to @${comment.authorUsername}...`}
            className="w-full text-xs p-2 rounded-lg border border-gray-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-400 bg-gray-50 placeholder:text-gray-400 resize-none text-black"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReplyBox(false)}
              className="px-3 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded-md transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingReply || !replyText.trim()}
              className="px-3 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 rounded-md transition"
            >
              {submittingReply ? "Posting…" : "Post Reply"}
            </button>
          </div>
        </form>
      )}

      {showReplies && (
        <div className="mt-1 flex flex-col gap-1">
          {replies.length === 0 ? (
            <p className="text-[11px] text-gray-400 italic py-1 pl-3">
              No replies yet.
            </p>
          ) : (
            replies.map((reply) => (
              <CommentNode
                key={reply.id}
                comment={reply}
                postId={postId}
                currentUsername={currentUsername}
                onDelete={handleChildDelete}
                onReplyAdded={handleChildReplyAdded}
                onToast={onToast}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

const removeCommentFromTree = (
  items: CommentItem[],
  targetId: string
): CommentItem[] => {
  return items
    .filter((item) => item.id !== targetId)
    .map((item) => ({
      ...item,
      replies: item.replies
        ? removeCommentFromTree(item.replies, targetId)
        : [],
    }));
};

export default function CommentsSection({
  postId,
  currentUsername,
  onToast,
}: CommentsSectionProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onToastRef = useRef(onToast);
  useEffect(() => {
    onToastRef.current = onToast;
  }, [onToast]);

  const fetchRootComments = useCallback(
    async (pageToLoad: number, append = false) => {
      if (pageToLoad === 0) setLoading(true);
      else setLoadingMore(true);

      try {
        const { data } = await api.get<PageResponse<CommentItem>>(
          `/posts/${postId}/comments?page=${pageToLoad}&size=10`
        );

        if (append) {
          setComments((prev) => [...prev, ...data.content]);
        } else {
          setComments(data.content);
        }

        setPage(data.number);
        setHasMore(!data.last);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to load comments";
        onToastRef.current(msg, "err");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [postId]
  );

  useEffect(() => {
    void fetchRootComments(0);
  }, [fetchRootComments]);

  const handleCreateRootComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || submitting) return;

    setSubmitting(true);
    const content = newComment.trim();

    try {
      const { data } = await api.post<CommentItem>(
        `/posts/${postId}/comments`,
        {
          content,
          parentCommentId: null,
        }
      );

      setNewComment("");
      // Add new comment at the top
      setComments((prev) => [data, ...prev]);
      onToast("Comment added", "ok");
    } catch (err: unknown) {
      if (err instanceof AxiosError && err.response?.status === 429) {
        onToast("Rate limit: Please wait 2 seconds before commenting again", "err");
      } else {
        const msg =
          err instanceof AxiosError
            ? err.response?.data?.message || err.message
            : "Failed to post comment";
        onToast(msg, "err");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const previousComments = comments;

    // Optimistically remove comment and descendants from UI immediately
    setComments((prev) => removeCommentFromTree(prev, commentId));

    try {
      await api.delete(`/posts/${postId}/comments/${commentId}`);
      onToast("Comment deleted", "ok");
    } catch (err: unknown) {
      if (err instanceof AxiosError && err.response?.status === 404) {
        // Already deleted elsewhere — treat as success, don't rollback, don't show error
        return;
      }

      // Rollback on failure
      setComments(previousComments);
      const msg =
        err instanceof AxiosError
          ? err.response?.data?.message || err.message
          : "Couldn't delete comment. Please try again.";
      onToast(msg, "err");
      throw err;
    }
  };

  const handleReplyAdded = (parentCommentId: string, newReply: CommentItem) => {
    setComments((prev) =>
      prev.map((c) =>
        c.id === parentCommentId
          ? { ...c, replies: [...(c.replies || []), newReply] }
          : c
      )
    );
  };

  return (
    <div className="mt-4 pt-3 border-t border-gray-100 flex flex-col gap-3">
      {/* New Comment Input */}
      <form onSubmit={handleCreateRootComment} className="flex gap-2">
        <input
          type="text"
          maxLength={2000}
          required
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Write a comment..."
          className="flex-1 text-xs px-3 py-2 rounded-lg border border-gray-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-400 bg-gray-50 placeholder:text-gray-400 text-black"
        />
        <button
          type="submit"
          disabled={submitting || !newComment.trim()}
          className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 rounded-lg transition shrink-0"
        >
          {submitting ? "Sending…" : "Comment"}
        </button>
      </form>

      {/* Comments Stream */}
      {loading ? (
        <div className="py-4 text-center text-xs text-gray-400">
          Loading discussion…
        </div>
      ) : comments.length === 0 ? (
        <p className="py-2 text-center text-xs text-gray-400 italic">
          No comments yet. Be the first to comment!
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {comments.map((c) => (
            <CommentNode
              key={c.id}
              comment={c}
              postId={postId}
              currentUsername={currentUsername}
              onDelete={handleDeleteComment}
              onReplyAdded={handleReplyAdded}
              onToast={onToast}
            />
          ))}

          {hasMore && (
            <button
              onClick={() => fetchRootComments(page + 1, true)}
              disabled={loadingMore}
              className="mt-2 py-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-medium hover:underline self-center transition disabled:opacity-50"
            >
              {loadingMore ? "Loading more comments…" : "Load more comments"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
