"use client";

import React, { useState, useMemo } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { INDIAN_STATES } from "@/lib/geo/states";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

export interface StateListProps {
  selectedCode?: string | null;
  counts?: Record<string, number> | null;
  onSelect?: (code: string) => void;
  className?: string;
}

export function StateList({
  selectedCode,
  counts,
  onSelect,
  className,
}: StateListProps) {
  const [query, setQuery] = useState("");
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // All 36 states sorted alphabetically by name
  const sortedStates = useMemo(() => {
    return [...INDIAN_STATES].sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const filteredStates = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedStates;
    return sortedStates.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q)
    );
  }, [query, sortedStates]);

  const content = (
    <div className="flex flex-col gap-3">
      {/* Search Input */}
      <div className="relative">
        <Input
          id="state-search-input"
          label="Search states"
          placeholder="Filter states..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="w-4 h-4 text-fg-muted" />}
          rightIcon={
            query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear state search"
                className="text-fg-muted hover:text-fg p-0.5 rounded-[4px]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : undefined
          }
          className="w-full text-sm"
        />
      </div>

      {/* State List Items */}
      <div
        role="listbox"
        aria-label="Indian states and union territories"
        className="max-h-[340px] overflow-y-auto divide-y divide-line/40 rounded-[--radius-card] border border-line bg-surface/60"
      >
        {filteredStates.length === 0 ? (
          <div className="p-4 text-center text-xs text-fg-muted select-none">
            No states match &ldquo;{query}&rdquo;
          </div>
        ) : (
          filteredStates.map((state) => {
            const isSelected = selectedCode?.toUpperCase() === state.code;
            const count = counts?.[state.code];
            const countText =
              count !== undefined
                ? count === 1
                  ? "1 issue"
                  : `${count} issues`
                : null;
            const ariaLabel = countText
              ? `${state.name}, ${countText}`
              : state.name;

            return (
              <button
                key={state.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-label={ariaLabel}
                onClick={() => onSelect?.(state.code)}
                className={cn(
                  "w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                  isSelected
                    ? "bg-accent-soft text-accent font-semibold"
                    : "text-fg hover:bg-surface-2 hover:text-fg"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-fg-subtle">
                    {state.code.replace("IN-", "")}
                  </span>
                  <span>{state.name}</span>
                </div>

                {countText && (
                  <span
                    className={cn(
                      "text-[11px] px-2 py-0.5 rounded-full",
                      count && count > 0
                        ? "bg-accent/15 text-accent font-medium"
                        : "text-fg-subtle"
                    )}
                  >
                    {countText}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className={cn("w-full flex flex-col", className)}>
      {/* Mobile Disclosure Button (< md) */}
      <div className="block md:hidden">
        <button
          type="button"
          aria-expanded={isMobileOpen}
          aria-controls="mobile-state-list-container"
          onClick={() => setIsMobileOpen((prev) => !prev)}
          className="w-full flex items-center justify-between py-2.5 px-3.5 rounded-[--radius-control] border border-line bg-surface-2 text-xs font-medium text-fg hover:bg-surface-3 transition-colors"
        >
          <span>or choose from a list ({filteredStates.length} states)</span>
          <ChevronDown
            className={cn(
              "w-4 h-4 text-fg-muted transition-transform duration-200",
              isMobileOpen && "rotate-180"
            )}
          />
        </button>

        {isMobileOpen && (
          <div
            id="mobile-state-list-container"
            className="mt-3 animate-in fade-in slide-in-from-top-1 duration-150"
          >
            {content}
          </div>
        )}
      </div>

      {/* Desktop Always Visible (>= md) */}
      <div className="hidden md:block">{content}</div>
    </div>
  );
}

