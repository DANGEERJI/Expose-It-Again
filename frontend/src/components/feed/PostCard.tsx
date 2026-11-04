"use client";

import React, { memo } from "react";
import Link from "next/link";
import { MessageSquare, MapPin } from "lucide-react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { UpvoteButton, formatCompactCount } from "./UpvoteButton";
import { ShareButton } from "./ShareButton";
import { getCategoryMeta } from "@/lib/categories";
import { timeAgo, formatDateTime } from "@/lib/time";
import type { PostResponse } from "@/lib/types";

export interface PostCardProps {
  post: PostResponse;
  variant?: "default" | "compact";
  isHighlighted?: boolean;
  className?: string;
}

export const PostCard = memo(function PostCard({
  post,
  variant = "default",
  isHighlighted = false,
  className,
}: PostCardProps) {
  const author = post.authorName || post.userName || "anonymous";
  const stateBadge = post.stateName || post.state;
  const timeDisplay = timeAgo(post.createdAt);
  const fullDateTime = formatDateTime(post.createdAt);

  const handleCardClick = (e: React.MouseEvent<HTMLElement>) => {
    // If text was selected by user dragging, do not navigate
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      return;
    }
    // If click originated from an interactive element (button, link, input), let it handle its own action
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, [role='button']")) {
      return;
    }
    // Otherwise, click the title link
    const titleLink = e.currentTarget.querySelector<HTMLAnchorElement>(
      `a[href="/post/${post.id}"]`
    );
    if (titleLink) {
      titleLink.click();
    }
  };

  const isCompact = variant === "compact";
  const displayedCategories = post.categories ? post.categories.slice(0, 2) : [];
  const remainingCatCount = post.categories ? post.categories.length - 2 : 0;

  return (
    <article
      aria-labelledby={`post-title-${post.id}`}
      onClick={handleCardClick}
      className={cn(
        "relative group w-full p-4 sm:p-5 rounded-[--radius-card] bg-surface border border-line shadow-none transition-all duration-150 ease-out cursor-pointer flex gap-3 sm:gap-4 select-text",
        "[@media(hover:hover)]:hover:bg-surface-2 [@media(hover:hover)]:hover:border-line-strong [@media(hover:hover)]:hover:-translate-y-[1px]",
        "active:translate-y-0 active:bg-surface-3",
        "motion-reduce:hover:translate-y-0 motion-reduce:transition-none",
        "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-canvas focus-within:outline-none",
        isCompact && "py-2 px-3 sm:px-4",
        isHighlighted && "border-l-2 border-l-accent",
        className
      )}
    >
      {/* Left: Avatar Column (40px desktop, 36px mobile) */}
      <div className="shrink-0 relative z-10 pt-0.5">
        <Link
          href={`/u/${author}`}
          className="block rounded-full focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
          aria-label={`Profile of ${author}`}
        >
          <div className="md:hidden">
            <Avatar username={author} size={36} />
          </div>
          <div className="hidden md:block">
            <Avatar username={author} size={40} />
          </div>
        </Link>
      </div>

      {/* Right Column: Meta, Title, Description, Context, Actions */}
      <div className="flex-1 min-w-0">
        {/* 1. Meta line */}
        <div className="text-[13px] text-fg-muted flex items-center gap-1.5 truncate relative z-10">
          <Link
            href={`/u/${author}`}
            className="font-semibold text-fg hover:underline truncate focus-visible:outline-none cursor-pointer"
          >
            {author}
          </Link>
          <span className="text-fg-subtle select-none">·</span>
          <time
            dateTime={post.createdAt}
            title={fullDateTime}
            className="text-fg-muted hover:text-fg transition-colors cursor-default shrink-0"
          >
            {timeDisplay}
          </time>
        </div>

        {/* 2. Title (2-line clamp) - contains the real Link with stretched-link pseudo-overlay */}
        <h2
          id={`post-title-${post.id}`}
          className="mt-1 text-[17px] font-semibold leading-snug text-fg line-clamp-2"
        >
          <Link
            href={`/post/${post.id}`}
            aria-label={`View issue: ${post.title}`}
            className="after:absolute after:inset-0 after:z-0 focus:outline-none cursor-pointer"
          >
            {post.title}
          </Link>
        </h2>

        {/* 3. Description (3-line clamp, capped at max-w-[70ch]) */}
        <p className="relative z-0 mt-2 text-[15px] leading-6 text-fg-muted line-clamp-3 select-text max-w-[70ch]">
          {post.description}
        </p>

        {/* 4. Context line: MapPin + State Name · up to two categories as ● label (+N) */}
        <div className="relative z-0 mt-3 text-[13px] text-fg-subtle flex flex-wrap items-center gap-x-3 gap-y-1">
          {stateBadge && (
            <span className="inline-flex items-center gap-1 text-fg-subtle">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-fg-subtle" />
              <span>{stateBadge}</span>
            </span>
          )}

          {displayedCategories.map((catValue) => {
            const meta = getCategoryMeta(catValue);
            const label = meta ? meta.label : catValue;
            const color = meta ? meta.color : "#94A3B8";
            return (
              <span
                key={catValue}
                className="inline-flex items-center gap-1.5 text-fg-muted"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </span>
            );
          })}

          {remainingCatCount > 0 && (
            <span className="text-fg-subtle font-medium">
              +{remainingCatCount}
            </span>
          )}
        </div>

        {/* 5. Action row (mt-3 pt-2 border-t border-line/60, relative z-10) */}
        <div className="relative z-10 mt-3 pt-2 border-t border-line/60 -ml-2 flex items-center justify-between max-w-[22rem]">
          {/* Upvote */}
          <UpvoteButton
            postId={post.id}
            likes={post.likes ?? 0}
            likedByMe={Boolean(post.likedByMe)}
          />

          {/* Comments link */}
          <Link
            href={`/post/${post.id}#comments`}
            aria-label={`${post.commentCount ?? 0} comments`}
            className={cn(
              "inline-flex items-center gap-1.5 h-9 min-w-9 px-2 rounded-full text-xs text-fg-subtle hover:text-fg hover:bg-surface-3 transition-colors select-none tabular-nums cursor-pointer",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            )}
          >
            <MessageSquare className="w-[18px] h-[18px]" />
            <span>{formatCompactCount(post.commentCount ?? 0)}</span>
          </Link>

          {/* Share button (omitted in compact variant) */}
          {!isCompact && (
            <ShareButton postId={post.id} title={post.title} />
          )}
        </div>
      </div>
    </article>
  );
});
