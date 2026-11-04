"use client";

import React, { useState, useRef, useEffect } from "react";
import axios from "axios";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useCreateComment } from "@/lib/hooks/useCreateComment";
import { cn } from "@/lib/cn";

export interface CommentComposerProps {
  postId: string;
  parentCommentId?: string;
  replyingToAuthor?: string;
  onCancel?: () => void;
  onSuccess?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
}

const MAX_CHARS = 2000;
const WARNING_THRESHOLD = 1900;

export function CommentComposer({
  postId,
  parentCommentId,
  replyingToAuthor,
  onCancel,
  onSuccess,
  autoFocus = false,
  placeholder,
  className,
}: CommentComposerProps) {
  const [content, setContent] = useState("");
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const createCommentMutation = useCreateComment(postId);

  // Auto-focus if requested
  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  // Rate limit countdown effect
  useEffect(() => {
    if (rateLimitSeconds <= 0) return;
    const timer = setInterval(() => {
      setRateLimitSeconds((prev) => {
        if (prev <= 1) {
          setErrorMessage(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimitSeconds]);

  // Adjust height dynamically
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    if (errorMessage && rateLimitSeconds === 0) {
      setErrorMessage(null);
    }
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 280)}px`;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      onCancel();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    }
  };

  const charCount = content.length;
  const isOverLimit = charCount > MAX_CHARS;
  const isDanger = charCount >= WARNING_THRESHOLD;
  const isEmpty = !content.trim();
  const isDisabled =
    isEmpty || isOverLimit || createCommentMutation.isPending || rateLimitSeconds > 0;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isDisabled) return;

    try {
      await createCommentMutation.mutateAsync({
        content: content.trim(),
        parentCommentId,
      });

      setContent("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
      onSuccess?.();
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 429) {
        const retryAfterHeader = err.response.headers?.["retry-after"];
        const parsed = parseInt(String(retryAfterHeader || "3"), 10);
        const waitTime = isNaN(parsed) || parsed <= 0 ? 3 : parsed;
        setRateLimitSeconds(waitTime);
        setErrorMessage("You're commenting too fast. Wait a moment.");
      } else if (axios.isAxiosError(err) && err.response?.data?.message) {
        setErrorMessage(err.response.data.message);
      } else {
        setErrorMessage("Could not post comment. Please try again.");
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "rounded-[--radius-card] border border-line bg-surface-1 p-3 transition-colors focus-within:border-accent/50",
        className
      )}
    >
      {replyingToAuthor && (
        <div className="mb-2 text-xs text-fg-subtle flex items-center justify-between">
          <span>
            Replying to <span className="font-semibold text-accent">@{replyingToAuthor}</span>
          </span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs text-fg-subtle hover:text-fg underline cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-2 p-2 rounded-[--radius-control] bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {errorMessage}
            {rateLimitSeconds > 0 && ` (${rateLimitSeconds}s)`}
          </span>
        </div>
      )}

      <textarea
        ref={textareaRef}
        value={content}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        disabled={createCommentMutation.isPending || rateLimitSeconds > 0}
        rows={parentCommentId ? 2 : 3}
        placeholder={
          placeholder ||
          (parentCommentId
            ? `Write a reply to @${replyingToAuthor || "user"}...`
            : "Write a comment...")
        }
        aria-label={parentCommentId ? "Reply content" : "Comment content"}
        className="w-full bg-transparent resize-none text-sm text-fg placeholder:text-fg-subtle focus:outline-hidden leading-relaxed"
      />

      <div className="mt-2 pt-2 border-t border-line/60 flex items-center justify-between gap-3">
        <div className="text-xs">
          <span
            className={cn(
              "font-mono",
              isOverLimit
                ? "text-danger font-semibold"
                : isDanger
                ? "text-danger"
                : "text-fg-subtle"
            )}
          >
            {charCount}/{MAX_CHARS}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={createCommentMutation.isPending}
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isDisabled}
            loading={createCommentMutation.isPending}
          >
            {parentCommentId ? "Reply" : "Comment"}
          </Button>
        </div>
      </div>
    </form>
  );
}
