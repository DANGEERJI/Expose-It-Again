import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

export const iconButtonVariants = cva(
  "inline-flex items-center justify-center transition-colors duration-150 rounded-[--radius-control] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-fg hover:bg-accent-hover active:opacity-90",
        secondary:
          "bg-surface-2 text-fg border border-line hover:border-line-strong hover:bg-surface-3 active:bg-surface-3",
        ghost:
          "bg-transparent text-fg hover:bg-surface-2 hover:text-fg active:bg-surface-3",
        danger:
          "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25 active:bg-danger/30",
      },
      size: {
        sm: "w-9 h-9",
        md: "w-11 h-11 min-w-[44px] min-h-[44px]", // 44px touch target
        lg: "w-12 h-12",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "md",
    },
  }
);

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof iconButtonVariants> {
  "aria-label": string; // Explicitly required for accessibility
  loading?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      variant,
      size,
      loading = false,
      disabled,
      children,
      "aria-label": ariaLabel,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        aria-label={ariaLabel}
        disabled={disabled || loading}
        aria-busy={loading}
        className={cn(iconButtonVariants({ variant, size }), className)}
        {...props}
      >
        {loading ? (
          <Spinner size={size === "sm" ? "sm" : "md"} />
        ) : (
          children
        )}
      </button>
    );
  }
);

IconButton.displayName = "IconButton";

