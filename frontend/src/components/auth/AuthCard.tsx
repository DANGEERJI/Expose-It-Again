import React from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/Card";
import { cn } from "@/lib/cn";

export interface AuthCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footerText?: string;
  footerLinkText?: string;
  footerLinkHref?: string;
  className?: string;
}

export function AuthCard({
  title,
  subtitle,
  children,
  footerText,
  footerLinkText,
  footerLinkHref,
  className,
}: AuthCardProps) {
  return (
    <Card className={cn("w-full max-w-[26rem] mx-auto bg-surface border border-line", className)}>
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-2xl font-semibold tracking-tight text-fg">
          {title}
        </CardTitle>
        <CardDescription className="text-sm text-fg-muted mt-1">
          {subtitle}
        </CardDescription>
      </CardHeader>

      <CardContent>{children}</CardContent>

      {footerText && footerLinkText && footerLinkHref && (
        <CardFooter className="justify-center text-xs text-fg-muted">
          <span>
            {footerText}{" "}
            <Link
              href={footerLinkHref}
              className="text-accent hover:text-accent-hover font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent rounded-[--radius-control]"
            >
              {footerLinkText}
            </Link>
          </span>
        </CardFooter>
      )}
    </Card>
  );
}

