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
  className?: string;
}

export const PostCard = memo(function PostCard({ post, className }: PostCardProps) {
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

  return (
    <article
      aria-labelledby={`post-title-${post.id}`}
      onClick={handleCardClick}
      className={cn(
        "relative group w-full rounded-[--radius-card] border border-line bg-surface/80 p-4 md:p-5 transition-all duration-150 cursor-pointer",
        "hover:border-line-strong hover:bg-surface-2/60",
        "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-canvas",
        className
      )}
    >
      {/* 1. Header row - sits above the stretched-link overlay with relative z-10 */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={`/u/${author}`}
            className="shrink-0 transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-accent rounded-full cursor-pointer"
            aria-label={`Profile of ${author}`}
          >
            <Avatar username={author} size={36} />
          </Link>
          <div className="flex items-center gap-1.5 text-xs truncate">
            <Link
              href={`/u/${author}`}
              className="font-medium text-fg hover:underline truncate focus-visible:outline-none cursor-pointer"
            >
              {author}
            </Link>
            <span className="text-fg-subtle select-none">·</span>
            <time
              dateTime={post.createdAt}
              title={fullDateTime}
              className="text-fg-subtle hover:text-fg-muted transition-colors cursor-default"
            >
              {timeDisplay}
            </time>
          </div>
        </div>

        {/* State badge if present */}
        {stateBadge && (
          <div className="shrink-0 flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium text-fg-muted bg-surface-2 border border-line/50">
            <MapPin className="w-3 h-3 text-accent" />
            <span className="truncate max-w-[8rem]">{stateBadge}</span>
          </div>
        )}
      </div>

      {/* 2. Title (2-line clamp) - contains the real Link with stretched-link pseudo-overlay */}
      <h2
        id={`post-title-${post.id}`}
        className="mt-3 font-semibold text-base md:text-lg text-fg line-clamp-2 leading-snug group-hover:text-accent transition-colors"
      >
        <Link
          href={`/post/${post.id}`}
          aria-label={`View issue: ${post.title}`}
          className="after:absolute after:inset-0 after:rounded-[--radius-card] after:z-0 focus:outline-none cursor-pointer"
        >
          {post.title}
        </Link>
      </h2>

      {/* 3. Description (3-line clamp) - text can still be selected */}
      <p className="relative z-0 mt-1.5 text-sm text-fg-muted line-clamp-3 leading-relaxed select-text">
        {post.description}
      </p>

      {/* 4. Category Badges */}
      {post.categories && post.categories.length > 0 && (
        <div className="relative z-0 mt-3.5 flex flex-wrap gap-1.5">
          {post.categories.map((catValue) => {
            const meta = getCategoryMeta(catValue);
            if (!meta) return null;
            const Icon = meta.icon;
            return (
              <span
                key={catValue}
                style={{
                  backgroundColor: `${meta.color}24`, // ~14% alpha
                  borderColor: `${meta.color}4D`, // ~30% alpha
                }}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium text-fg border select-none"
              >
                <Icon
                  style={{ color: meta.color }}
                  className="w-3 h-3 shrink-0"
                />
                <span>{meta.label}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* 5. Footer Row (Buttons sit above the stretched link with relative z-10) */}
      <div className="relative z-10 mt-auto pt-3 border-t border-line/40 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {/* Upvote button */}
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
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[--radius-control] text-xs font-medium text-fg-muted hover:text-fg bg-surface-2 hover:bg-surface-3 transition-colors select-none cursor-pointer",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
            )}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{formatCompactCount(post.commentCount ?? 0)}</span>
          </Link>
        </div>

        {/* Share button */}
        <ShareButton postId={post.id} title={post.title} />
      </div>
    </article>
  );
});
