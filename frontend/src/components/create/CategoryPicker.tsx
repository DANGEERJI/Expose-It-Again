"use client";

import React from "react";
import { CATEGORIES } from "@/lib/categories";
import type { PostCategory } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Check } from "lucide-react";

export interface CategoryPickerProps {
  selected: PostCategory[];
  onChange: (categories: PostCategory[]) => void;
  error?: string;
  disabled?: boolean;
}

export function CategoryPicker({
  selected,
  onChange,
  error,
  disabled = false,
}: CategoryPickerProps) {
  const toggleCategory = (cat: PostCategory) => {
    if (disabled) return;
    if (selected.includes(cat)) {
      onChange(selected.filter((c) => c !== cat));
    } else {
      if (selected.length >= 3) {
        return;
      }
      onChange([...selected, cat]);
    }
  };

  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Select categories">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-fg">
          Categories <span className="text-accent">*</span>
        </label>
        <span className="text-xs text-fg-muted">
          Select 1–3 ({selected.length}/3 selected)
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const isSelected = selected.includes(cat.value);
          const Icon = cat.icon;
          const isMaxReached = selected.length >= 3 && !isSelected;

          return (
            <button
              key={cat.value}
              type="button"
              disabled={disabled || (isMaxReached && !isSelected)}
              onClick={() => toggleCategory(cat.value)}
              aria-pressed={isSelected}
              className={cn(
                "inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all select-none cursor-pointer",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                isSelected
                  ? "bg-accent/15 border-accent text-accent font-semibold shadow-xs"
                  : "bg-surface border-line text-fg-muted hover:border-line-strong hover:text-fg hover:bg-surface-2",
                disabled && "opacity-50 cursor-not-allowed",
                isMaxReached && !isSelected && "opacity-40 cursor-not-allowed"
              )}
            >
              <Icon className="w-3.5 h-3.5" style={{ color: isSelected ? undefined : cat.color }} />
              <span>{cat.label}</span>
              {isSelected && <Check className="w-3 h-3 text-accent stroke-[3]" />}
            </button>
          );
        })}
      </div>

      {error && (
        <p className="text-xs text-danger font-medium mt-0.5" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

