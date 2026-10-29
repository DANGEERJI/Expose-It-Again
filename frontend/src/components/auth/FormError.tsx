"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/cn";

export interface FormErrorProps extends React.HTMLAttributes<HTMLDivElement> {
  message?: string | null;
  retryAfterSeconds?: number | null;
  variant?: "danger" | "success";
  onCountdownComplete?: () => void;
}

export function FormError({
  message,
  retryAfterSeconds,
  variant = "danger",
  onCountdownComplete,
  className,
  ...props
}: FormErrorProps) {
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(
    retryAfterSeconds ?? null
  );
  const [prevRetry, setPrevRetry] = useState(retryAfterSeconds);

  if (retryAfterSeconds !== prevRetry) {
    setPrevRetry(retryAfterSeconds);
    setSecondsRemaining(retryAfterSeconds ?? null);
  }

  useEffect(() => {
    if (!secondsRemaining || secondsRemaining <= 0) return;

    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          onCountdownComplete?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [secondsRemaining, onCountdownComplete]);

  if (!message && !secondsRemaining) {
    return null;
  }

  const isSuccess = variant === "success";
  const displayMessage =
    secondsRemaining !== null && secondsRemaining > 0
      ? `Too many attempts. Try again in ${secondsRemaining} second${
          secondsRemaining === 1 ? "" : "s"
        }.`
      : message;

  return (
    <div
      role="alert"
      className={cn(
        "p-3 rounded-[--radius-control] border text-sm flex items-start gap-2.5 transition-all duration-150 select-none",
        isSuccess
          ? "bg-success/15 border-success/30 text-success"
          : "bg-danger/15 border-danger/30 text-danger",
        className
      )}
      {...props}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      )}
      <span className="font-medium leading-relaxed">{displayMessage}</span>
    </div>
  );
}
