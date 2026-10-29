"use client";

import React from "react";
import { cn } from "@/lib/cn";

export interface StateTooltipProps {
  name: string;
  count?: number | null;
  x: number;
  y: number;
  visible: boolean;
  className?: string;
}

export function StateTooltip({
  name,
  count,
  x,
  y,
  visible,
  className,
}: StateTooltipProps) {
  if (!visible) return null;

  const countText =
    count !== undefined && count !== null
      ? count === 1
        ? "1 issue"
        : `${count} issues`
      : null;

  return (
    <div
      role="tooltip"
      className={cn(
        "fixed pointer-events-none z-50 px-3 py-1.5 rounded-[--radius-control]",
        "bg-surface-2/95 border border-line-strong text-fg shadow-xl backdrop-blur-xs",
        "transition-transform duration-75 ease-out select-none",
        className
      )}
      style={{
        left: `${x + 14}px`,
        top: `${y + 14}px`,
      }}
    >
      <div className="font-semibold text-xs tracking-tight text-fg">{name}</div>
      {countText && (
        <div className="text-[11px] font-medium text-accent mt-0.5">
          {countText}
        </div>
      )}
    </div>
  );
}
