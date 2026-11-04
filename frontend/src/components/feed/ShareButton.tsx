"use client";

import React from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";

export interface ShareButtonProps {
  postId: string;
  title?: string;
  className?: string;
}

export function ShareButton({ postId, title, className }: ShareButtonProps) {
  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const postUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/post/${postId}`
        : `/post/${postId}`;

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({
          title: title || "ExposeIt Issue",
          url: postUrl,
        });
        return;
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(postUrl);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy link to clipboard");
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label="Share issue"
      className={cn(
        "inline-flex items-center gap-1.5 h-9 min-w-9 px-2 rounded-full text-xs text-fg-subtle hover:text-fg hover:bg-surface-3 transition-colors select-none cursor-pointer",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
        className
      )}
    >
      <Share2 className="w-[18px] h-[18px]" />
      <span>Share</span>
    </button>
  );
}
