import React from "react";
import { X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ChipProps extends React.HTMLAttributes<HTMLDivElement> {
  active?: boolean;
  removable?: boolean;
  onRemove?: (e: React.MouseEvent) => void;
  icon?: LucideIcon;
  removeAriaLabel?: string;
  disabled?: boolean;
}

export function Chip({
  className,
  active = false,
  removable = false,
  onRemove,
  icon: Icon,
  removeAriaLabel = "Remove filter",
  disabled = false,
  children,
  onClick,
  ...props
}: ChipProps) {
  const isClickable = Boolean(onClick) && !disabled;

  return (
    <div
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={disabled ? undefined : onClick}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.(e as unknown as React.MouseEvent<HTMLDivElement>);
              }
            }
          : undefined
      }
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-colors select-none",
        active
          ? "bg-accent-soft border-accent text-fg"
          : "bg-surface-2 border-line text-fg hover:border-line-strong",
        isClickable &&
          "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        disabled && "opacity-50 pointer-events-none",
        className
      )}
      {...props}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />}
      <span className="truncate max-w-[200px]">{children}</span>
      {removable && (
        <button
          type="button"
          aria-label={removeAriaLabel}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            onRemove?.(e);
          }}
          className="p-0.5 -mr-1 rounded-full text-fg-muted hover:text-fg hover:bg-surface-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

