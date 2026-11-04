"use client";

import React, { useEffect } from "react";
import { X, MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

export interface StatePanelProps {
  stateCode: string;
  stateName: string;
  count?: number | null;
  onSelect: (code: string) => void;
  onClose?: () => void;
  className?: string;
}

export function StatePanel({
  stateCode,
  stateName,
  count,
  onSelect,
  onClose,
  className,
}: StatePanelProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const countLabel =
    count !== undefined && count !== null
      ? count === 1
        ? "1 civic issue reported"
        : `${count} civic issues reported`
      : "Civic issues across the state";

  return (
    <div
      role="region"
      aria-label={`Selected state: ${stateName}`}
      className={cn(
        "w-full p-4 rounded-[--radius-card] bg-surface-2 border border-line-strong",
        "shadow-[0_12px_40px_rgb(0_0_0_/_0.5)] flex flex-col gap-3 transition-all animate-in fade-in slide-in-from-bottom-2",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-accent-soft flex items-center justify-center text-accent">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-fg tracking-tight">
              {stateName}
            </h3>
            <p className="text-xs text-fg-muted">{countLabel}</p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close state panel"
            className="p-1 rounded-[6px] text-fg-muted hover:text-fg hover:bg-surface-3 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <Button
        variant="primary"
        size="md"
        className="w-full"
        onClick={() => onSelect(stateCode)}
      >
        Show issues in {stateName}
      </Button>
    </div>
  );
}

