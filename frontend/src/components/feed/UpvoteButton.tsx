"use client";

import React from "react";
import { ArrowBigUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { useUpvote } from "@/lib/hooks/useUpvote";

export interface UpvoteButtonProps {
  postId: string;
  likes: number;
  likedByMe: boolean;
  className?: string;
}

export function formatCompactCount(count: number): string {
  if (count < 1000) return String(count);
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count);
}

export function UpvoteButton({
  postId,
  likes,
  likedByMe,
  className,
}: UpvoteButtonProps) {
  const upvoteMutation = useUpvote(postId);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (upvoteMutation.isPending) return;
    upvoteMutation.mutate(likedByMe);
  };

  const countDisplay = formatCompactCount(likes);

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={upvoteMutation.isPending}
      aria-label={likedByMe ? "Remove upvote" : "Upvote"}
      aria-pressed={likedByMe}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[--radius-control] text-xs font-semibold select-none transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
        likedByMe
          ? "bg-accent/15 text-accent hover:bg-accent/25"
          : "bg-surface-2 text-fg-muted hover:text-fg hover:bg-surface-3",
        upvoteMutation.isPending && "opacity-70 cursor-not-allowed",
        className
      )}
    >
      <ArrowBigUp
        className={cn(
          "w-4 h-4 transition-transform",
          likedByMe && "fill-accent text-accent"
        )}
      />
      <span>{countDisplay}</span>
    </button>
  );
}
