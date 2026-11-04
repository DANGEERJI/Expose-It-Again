import React from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

export interface LogoProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  href?: string;
}

export function Logo({
  size = "md",
  showText = true,
  href,
  className,
  ...props
}: LogoProps) {
  const iconSizes = {
    sm: "w-6 h-6",
    md: "w-8 h-8",
    lg: "w-10 h-10",
  };

  const textSizes = {
    sm: "text-base",
    md: "text-xl",
    lg: "text-2xl",
  };

  const content = (
    <div
      aria-label="ExposeIt"
      className={cn(
        "inline-flex items-center gap-2.5 font-display font-semibold select-none tracking-tight",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "relative flex items-center justify-center rounded-[--radius-card] bg-accent text-accent-fg",
          iconSizes[size]
        )}
      >
        {/* Civic pin / flame icon mark */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-3/5 h-3/5"
        >
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
          <circle cx="12" cy="9" r="2.5" fill="currentColor" />
        </svg>
      </div>
      {showText && (
        <span className={cn("text-fg font-display", textSizes[size])}>
          Expose<span className="text-accent">It</span>
        </span>
      )}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label="ExposeIt"
        className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rounded-[8px] inline-flex items-center"
      >
        {content}
      </Link>
    );
  }

  return content;
}

