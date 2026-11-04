import React from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full py-8 border-t border-line bg-surface/50">
      <div className="max-w-[100rem] mx-auto px-[clamp(1rem,2vw,2.5rem)] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Logo size="sm" />
          <span className="text-xs text-fg-muted">
            &copy; {currentYear} ExposeIt. All rights reserved.
          </span>
        </div>

        <nav aria-label="Footer navigation" className="flex items-center gap-6">
          <Link
            href="/login"
            className="text-xs text-fg-muted hover:text-fg transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="text-xs text-fg-muted hover:text-fg transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          >
            Register
          </Link>
        </nav>
      </div>
    </footer>
  );
}

