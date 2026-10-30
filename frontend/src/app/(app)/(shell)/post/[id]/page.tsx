"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import {
  ArrowLeft,
  MapPin,
  ExternalLink,
  MessageSquare,
  MoreHorizontal,
  Trash2,
  FileQuestion,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/DropdownMenu";
import { UpvoteButton } from "@/components/feed/UpvoteButton";
import { ShareButton } from "@/components/feed/ShareButton";
import { LocationMiniMap } from "@/components/map/leaflet/LocationMiniMap";
import { CommentsSection } from "@/components/comments/CommentsSection";
import { usePost } from "@/lib/hooks/usePost";
import { useDeletePost } from "@/lib/hooks/useDeletePost";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { getCategoryMeta } from "@/lib/categories";
import { timeAgo, formatDateTime } from "@/lib/time";

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params?.id || "");

  const { data: post, isLoading, isError, error, refetch } = usePost(id);
  const { data: currentUser } = useCurrentUser();
  const deletePostMutation = useDeletePost();

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Auto-scroll to #comments if requested in URL
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#comments") {
      const timer = setTimeout(() => {
        const el = document.getElementById("comments");
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [post?.id]);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/dashboard");
    }
  };

  const handleScrollToComments = () => {
    const el = document.getElementById("comments");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
      const textarea = el.querySelector("textarea");
      if (textarea) textarea.focus();
    }
  };

  // Sticky SOLID top bar
  const topBar = (
    <div className="sticky top-0 z-30 bg-canvas border-b border-line px-4 sm:px-6 py-3 flex items-center justify-between transition-colors">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="p-1.5 -ml-1.5 rounded-[--radius-control] hover:bg-surface-2 text-fg-subtle hover:text-fg transition-colors cursor-pointer select-none"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-semibold text-fg tracking-tight">Issue</h1>
      </div>

      {post && (
        <div className="flex items-center gap-2">
          <ShareButton postId={post.id} title={post.title} />
          {currentUser?.userName &&
            (post.authorName || post.userName) === currentUser.userName && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="p-1.5 rounded-[--radius-control] hover:bg-surface-2 text-fg-subtle hover:text-fg transition-colors cursor-pointer"
                    aria-label="More actions"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="text-danger focus:bg-danger/10 focus:text-danger cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete issue
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
        </div>
      )}
    </div>
  );

  if (isLoading) {
    return (
      <div className="min-h-screen pb-16">
        {topBar}
        <div className="w-full max-w-(--breakpoint-2xl) mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="w-28 h-4" />
                <Skeleton className="w-20 h-3" />
              </div>
            </div>
            <Skeleton className="w-3/4 h-8" />
            <Skeleton className="w-full h-24" />
          </div>
          <Skeleton className="w-full h-48 rounded-[--radius-card]" />
        </div>
      </div>
    );
  }

  // Friendly 404 page
  const is404 =
    axios.isAxiosError(error) &&
    (error.response?.status === 404 || error.status === 404);

  if (is404) {
    return (
      <div className="min-h-screen pb-16">
        {topBar}
        <div className="py-16 px-4 flex justify-center">
          <EmptyState
            icon={FileQuestion}
            title="Issue not found"
            description="This issue does not exist or may have been deleted."
            actionLabel="Back to Home"
            onAction={() => router.push("/dashboard")}
          />
        </div>
      </div>
    );
  }

  if (isError || !post) {
    return (
      <div className="min-h-screen pb-16">
        {topBar}
        <div className="py-16 px-4 flex justify-center">
          <ErrorState
            title="Could not load issue"
            description={
              error?.message ||
              "An unexpected error occurred while loading this issue."
            }
            onRetry={() => refetch()}
          />
        </div>
      </div>
    );
  }

  const author = post.authorName || post.userName || "anonymous";
  const formattedDate = formatDateTime(post.createdAt);
  const relativeTime = timeAgo(post.createdAt);
  const stateLabel = post.stateName || post.state;

  const locationCard = (
    <div className="rounded-[--radius-card] border border-line bg-surface p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-accent" />
          Location
        </h3>
        {stateLabel && (
          <span className="text-xs font-medium text-fg-muted">{stateLabel}</span>
        )}
      </div>

      <div className="rounded-xs overflow-hidden border border-line">
        <LocationMiniMap
          lat={post.latitude}
          lon={post.longitude}
          height={200}
        />
      </div>

      <div className="flex flex-col gap-1.5 pt-1 text-xs">
        <span className="font-mono text-fg-muted">
          {post.latitude.toFixed(4)}, {post.longitude.toFixed(4)}
          {stateLabel ? ` · ${stateLabel}` : ""}
        </span>
        <a
          href={`https://www.google.com/maps?q=${post.latitude},${post.longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline inline-flex items-center gap-1 font-medium w-fit cursor-pointer"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen pb-16">
      {topBar}

      <main className="w-full max-w-(--breakpoint-2xl) mx-auto p-4 sm:p-6 lg:p-8">
        {/* Responsive Grid: Section 5.6 fluid 2-column layout on 2xl */}
        <div className="grid grid-cols-1 2xl:grid-cols-[1fr_24rem] gap-8 items-start">
          {/* Main Column */}
          <div className="space-y-6 min-w-0">
            {/* Header: Author + Meta */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <Link href={`/u/${author}`} className="shrink-0">
                  <Avatar username={author} size={36} />
                </Link>
                <div>
                  <Link
                    href={`/u/${author}`}
                    className="font-semibold text-fg text-sm hover:underline"
                  >
                    {author}
                  </Link>
                  <div className="flex items-center gap-2 text-xs text-fg-subtle">
                    <time title={formattedDate}>{relativeTime}</time>
                    {stateLabel && (
                      <>
                        <span>·</span>
                        <span className="font-medium text-fg-muted">{stateLabel}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {stateLabel && (
                <Badge variant="default" className="text-xs shrink-0">
                  {stateLabel}
                </Badge>
              )}
            </div>

            {/* Title */}
            <h1 className="text-2xl sm:text-3xl font-bold text-fg tracking-tight break-words">
              {post.title}
            </h1>

            {/* Category Badges */}
            {post.categories && post.categories.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {post.categories.map((cat) => {
                  const meta = getCategoryMeta(cat);
                  return (
                    <Badge
                      key={cat}
                      color={meta.color}
                      icon={meta.icon}
                      className="text-xs"
                    >
                      {meta.label}
                    </Badge>
                  );
                })}
              </div>
            )}

            {/* Description: full, whitespace-pre-wrap, [overflow-wrap:anywhere], no auto-linking */}
            <div className="text-fg-muted text-base sm:text-lg leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] pt-2">
              {post.description}
            </div>

            {/* Mobile / Tablet Location Card (hidden on 2xl) */}
            <div className="2xl:hidden pt-4">
              {locationCard}
            </div>

            {/* Action Bar */}
            <div className="flex items-center gap-3 pt-4 pb-2 border-y border-line/60">
              <UpvoteButton
                postId={post.id}
                likes={post.likes}
                likedByMe={post.likedByMe}
              />

              <button
                type="button"
                onClick={handleScrollToComments}
                aria-label={`${post.commentCount ?? 0} comments`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[--radius-control] text-xs font-medium text-fg-muted hover:text-fg bg-surface-2 hover:bg-surface-3 transition-colors cursor-pointer select-none"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{post.commentCount ?? 0} Comments</span>
              </button>

              <ShareButton postId={post.id} title={post.title} />
            </div>

            {/* Comments Section */}
            <CommentsSection
              postId={post.id}
              commentCount={post.commentCount}
            />
          </div>

          {/* Right Rail: Sticky Location Card on 2xl screens */}
          <aside className="hidden 2xl:block sticky top-20 space-y-6">
            {locationCard}
          </aside>
        </div>
      </main>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete this issue?"
        description="Delete this issue? This also removes its comments and upvotes. This cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        loading={deletePostMutation.isPending}
        onConfirm={() => deletePostMutation.mutate(post.id)}
      />
    </div>
  );
}
