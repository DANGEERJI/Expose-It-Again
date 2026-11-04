import React from "react";
import { cn } from "@/lib/cn";

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
}

export interface SegmentedProps<T extends string = string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
  ariaLabel?: string;
}

export function Segmented<T extends string = string>({
  options,
  value,
  onChange,
  className,
  size = "md",
  ariaLabel = "Options",
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center p-1 bg-surface-2 border border-line rounded-[--radius-control] gap-1 select-none",
        size === "sm" ? "h-9" : "h-11",
        className
      )}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const Icon = option.icon;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center justify-center font-medium rounded-[--radius-control] transition-all duration-150 cursor-pointer",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              size === "sm" ? "px-2.5 py-1 text-xs gap-1.5" : "px-3.5 py-1.5 text-sm gap-2",
              isSelected
                ? "bg-surface-3 text-fg font-semibold"
                : "text-fg-muted hover:text-fg hover:bg-surface-3/50",
              option.disabled && "opacity-40 cursor-not-allowed pointer-events-none"
            )}
          >
            {Icon && <Icon className={size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} />}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

