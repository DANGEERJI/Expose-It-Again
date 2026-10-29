"use client";

import React, { useState, useEffect, useRef, useMemo, Suspense } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { SlidersHorizontal, AlertCircle, Inbox } from "lucide-react";
import axios from "axios";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/feed/SearchInput";
import { SortToggle } from "@/components/feed/SortToggle";
import { FilterChips } from "@/components/feed/FilterChips";
import { FilterSheet } from "@/components/feed/FilterSheet";
import { PostCard } from "@/components/feed/PostCard";
import { PostCardSkeleton } from "@/components/feed/PostCardSkeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { useFeedFilters } from "@/lib/hooks/useFeedFilters";
import { getPosts } from "@/lib/api/posts";
import { queryKeys } from "@/lib/queryKeys";
import {
  filtersToApiParams,
  type FeedFilters,
  type SortOption,
} from "@/lib/filters";
import type { PostResponse, PagedResponse } from "@/lib/types";

const PAGE_SIZE = 20;
const MAX_TOTAL_POSTS = 10000;

function DashboardContent() {
  const { filters, setFilters, updateFilter, removeFilter, clearAllFilters } =
    useFeedFilters();

  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const observerTargetRef = useRef<HTMLDivElement | null>(null);

  // Calculate active filter count for badge on Filters button
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.state) count += 1;
    if (filters.cat && filters.cat.length > 0) count += filters.cat.length;
    if (filters.lat !== undefined && filters.lon !== undefined) count += 1;
    if (filters.q) count += 1;
    return count;
  }, [filters]);

  // Infinite query for feed
  const {
    data,
    error,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteQuery<PagedResponse<PostResponse>, Error>({
    queryKey: queryKeys.feed(filters),
    queryFn: ({ pageParam = 0, signal }) => {
      const apiParams = filtersToApiParams(filters, pageParam as number, PAGE_SIZE);
      return getPosts(apiParams, signal);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      if (lastPage.last || lastPage.number + 1 >= lastPage.totalPages) {
        return undefined;
      }
      const nextPage = lastPage.number + 1;
      if ((nextPage + 1) * PAGE_SIZE > MAX_TOTAL_POSTS) {
        return undefined;
      }
      return nextPage;
    },
  });

  // Infinite scroll IntersectionObserver sentinel with rootMargin 400px
  useEffect(() => {
    const sentinel = observerTargetRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "400px" }
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  // Flatten posts across pages
  const allPosts = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap((page) => page.content);
  }, [data]);

  // Handle Search Input Change
  const handleSearchChange = (query: string) => {
    if (query) {
      updateFilter("q", query);
    } else {
      removeFilter("q");
    }
  };

  // Handle Sort Toggle Change
  const handleSortChange = (newSort: SortOption) => {
    updateFilter("sort", newSort);
  };

  // Handle Filter Removal from Chips
  const handleRemoveChip = (key: keyof FeedFilters, subValue?: string) => {
    if (key === "cat" && subValue && filters.cat) {
      const nextCats = filters.cat.filter((c) => c !== subValue);
      updateFilter("cat", nextCats.length > 0 ? nextCats : undefined);
    } else {
      removeFilter(key);
    }
  };

  // Check if error is 429 Too Many Requests
  const isRateLimited =
    axios.isAxiosError(error) && error.response?.status === 429;
  const retryAfterHeader =
    axios.isAxiosError(error)
      ? error.response?.headers?.["retry-after"]
      : null;
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : null;

  return (
    <div className="w-full flex flex-col gap-4">
      {/* 1. Header Bar: SearchInput, Filters Button, SortToggle */}
      <div className="sticky top-14 md:top-0 z-30 bg-canvas border-b border-line pt-1 pb-3 space-y-3">
        <div className="flex items-center gap-2.5">
          {/* SearchInput with 300ms debounce */}
          <div className="flex-1 min-w-0">
            <SearchInput
              value={filters.q || ""}
              onChange={handleSearchChange}
              placeholder="Search issues"
            />
          </div>

          {/* Filters Button */}
          <button
            type="button"
            onClick={() => setIsFilterSheetOpen(true)}
            aria-label={`Open filters${
              activeFilterCount > 0 ? `, ${activeFilterCount} active` : ""
            }`}
            className={cn(
              "relative h-11 px-3.5 rounded-[--radius-control] border font-medium text-xs flex items-center gap-2 transition-colors shrink-0",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
              activeFilterCount > 0
                ? "bg-accent/10 border-accent/40 text-accent font-semibold"
                : "bg-surface-2 border-line text-fg hover:border-line-strong hover:bg-surface-3"
            )}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-accent text-accent-fg font-bold text-[10px] flex items-center justify-center shrink-0">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* SortToggle & Active Chips Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <SortToggle
            sort={filters.sort || (filters.q ? "relevance" : "latest")}
            hasSearchQuery={Boolean(filters.q)}
            onChange={handleSortChange}
          />
        </div>

        {/* 2. FilterChips Row */}
        <FilterChips
          filters={filters}
          onRemoveFilter={handleRemoveChip}
          onClearAll={clearAllFilters}
        />
      </div>

      {/* 3. FilterSheet Drawer / Bottom Sheet */}
      <FilterSheet
        open={isFilterSheetOpen}
        onOpenChange={setIsFilterSheetOpen}
        filters={filters}
        onApply={(draft) => setFilters(draft, { push: true })}
      />

      {/* 4. Feed Content / States */}
      <div className="w-full space-y-4 pt-1">
        {/* Loading Skeletons */}
        {isLoading && (
          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))]">
            <PostCardSkeleton />
            <PostCardSkeleton />
            <PostCardSkeleton />
          </div>
        )}

        {/* Error State */}
        {isError && !isLoading && (
          <div className="py-6">
            {isRateLimited ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center p-8 text-center rounded-[--radius-card] bg-surface/50 border border-line"
              >
                <div className="w-12 h-12 rounded-full bg-warning/10 border border-warning/30 flex items-center justify-center text-warning mb-3">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <h4 className="text-base font-semibold text-fg mb-1">
                  Slow down a little
                </h4>
                <p className="text-sm text-fg-muted mb-4">
                  {retryAfterSeconds
                    ? `Please wait ${retryAfterSeconds} seconds before making more requests.`
                    : "You're sending requests too quickly. Please pause for a moment."}
                </p>
                <Button variant="secondary" size="sm" onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            ) : (
              <ErrorState error={error} onRetry={() => refetch()} />
            )}
          </div>
        )}

        {/* Empty States */}
        {!isLoading && !isError && allPosts.length === 0 && (
          <div className="py-8">
            {activeFilterCount > 0 ? (
              <EmptyState
                icon={Inbox}
                title="No issues match these filters"
                description="Try loosening your search terms, changing the state, or resetting your filters."
                actionLabel="Clear filters"
                onAction={clearAllFilters}
              />
            ) : (
              <EmptyState
                icon={Inbox}
                title="No issues yet"
                description="Be the first to report a civic or community issue in your area."
                actionLabel="Report an issue"
                onAction={() => {
                  window.location.href = "/create";
                }}
              />
            )}
          </div>
        )}

        {/* Post Cards List */}
        {!isLoading && !isError && allPosts.length > 0 && (
          <div className="space-y-6">
            <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))]">
              {allPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}

              {/* Loading more skeletons */}
              {isFetchingNextPage && (
                <>
                  <PostCardSkeleton />
                  <PostCardSkeleton />
                </>
              )}
            </div>

            {/* End of list indicator */}
            {!hasNextPage && (
              <div className="py-8 text-center select-none">
                <p className="text-xs font-medium text-fg-subtle">
                  You&apos;re all caught up
                </p>
              </div>
            )}

            {/* IntersectionObserver Sentinel */}
            <div ref={observerTargetRef} className="h-4 w-full" />
          </div>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))] pt-4">
          <PostCardSkeleton />
          <PostCardSkeleton />
          <PostCardSkeleton />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
