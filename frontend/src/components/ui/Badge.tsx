import React from "react";
import { cn } from "@/lib/cn";
import type { LucideIcon } from "lucide-react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: string; // Hex color string, e.g. '#60A5FA'
  icon?: LucideIcon;
  variant?: "default" | "accent" | "danger" | "success";
}

export function Badge({
  className,
  color,
  icon: Icon,
  variant = "default",
  children,
  style,
  ...props
}: BadgeProps) {
  // If custom color is provided, apply 14% alpha bg and 30% alpha border per Section 5.3
  const customStyle: React.CSSProperties = color
    ? {
        backgroundColor: `${color}24`, // ~14% alpha
        borderColor: `${color}4D`, // ~30% alpha
        ...style,
      }
    : { ...style };

  const variantClasses = {
    default: "bg-surface-2 border-line text-fg",
    accent: "bg-accent-soft border-accent/30 text-fg",
    danger: "bg-danger/15 border-danger/30 text-danger",
    success: "bg-success/15 border-success/30 text-success",
  };

  return (
    <span
      style={customStyle}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border select-none transition-colors",
        !color && variantClasses[variant],
        className
      )}
      {...props}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />}
      <span>{children}</span>
    </span>
  );
}

