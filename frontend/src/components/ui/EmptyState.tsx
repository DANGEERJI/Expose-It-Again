import React from "react";
import { Inbox, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center p-8 text-center rounded-[--radius-card] bg-surface/50 border border-line",
        className
      )}
      {...props}
    >
      <div className="w-12 h-12 rounded-full bg-surface-2 border border-line flex items-center justify-center text-fg-muted mb-3.5">
        <Icon className="w-6 h-6" strokeWidth={1.75} />
      </div>
      <h4 className="text-base font-semibold text-fg tracking-tight mb-1">
        {title}
      </h4>
      {description && (
        <p className="text-sm text-fg-muted max-w-sm mb-4 leading-normal">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

