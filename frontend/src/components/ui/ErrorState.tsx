import React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";
import { getErrorMessage } from "@/lib/errors";

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  error?: unknown;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  error,
  message,
  onRetry,
  retryLabel = "Try again",
  className,
  ...props
}: ErrorStateProps) {
  const displayMessage =
    message || (error ? getErrorMessage(error) : "Something went wrong.");

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center p-8 text-center rounded-[--radius-card] bg-surface/50 border border-line",
        className
      )}
      {...props}
    >
      <div className="w-12 h-12 rounded-full bg-danger/10 border border-danger/25 flex items-center justify-center text-danger mb-3.5">
        <AlertCircle className="w-6 h-6" strokeWidth={1.75} />
      </div>
      <h4 className="text-base font-semibold text-fg tracking-tight mb-1">
        Unable to load data
      </h4>
      <p className="text-sm text-fg-muted max-w-sm mb-4 leading-normal">
        {displayMessage}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

