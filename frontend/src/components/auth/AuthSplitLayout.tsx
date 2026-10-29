"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Logo } from "@/components/ui/Logo";

const IndiaOutlineMap = dynamic(
  () => import("@/components/landing/IndiaOutlineMap"),
  { ssr: false }
);

export interface AuthSplitLayoutProps {
  children: React.ReactNode;
}

export function AuthSplitLayout({ children }: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-canvas text-fg">
      {/* Left Brand Panel (>= lg screens) */}
      <div className="hidden lg:flex lg:flex-1 relative bg-surface border-r border-line p-12 flex-col justify-between overflow-hidden">
        {/* Ambient background glow */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(255,122,26,0.12)_0%,transparent_60%)] pointer-events-none" />

        <div className="relative z-10">
          <Logo href="/" size="lg" />
        </div>

        <div className="relative z-10 max-w-md my-auto space-y-4">
          <h2 className="font-display text-4xl font-semibold tracking-tight text-fg leading-tight">
            See the problem. <br />
            Pin it. <br />
            <span className="text-accent">Make it impossible to ignore.</span>
          </h2>
          <p className="text-fg-muted text-base">
            Join citizens across India highlighting neighborhood issues, tracking repairs, and building cleaner, safer streets.
          </p>
        </div>

        {/* Faint India outline map art in background */}
        <div className="absolute right-[-10%] bottom-[-5%] w-[30rem] h-[32.5rem] opacity-15 pointer-events-none">
          <IndiaOutlineMap />
        </div>

        <div className="relative z-10 text-xs text-fg-subtle">
          &copy; {new Date().getFullYear()} ExposeIt. All rights reserved.
        </div>
      </div>

      {/* Right Column (or full mobile screen) */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-12">
        {/* Mobile Logo (< lg screens) */}
        <div className="lg:hidden mb-6 flex justify-center">
          <Logo href="/" size="lg" />
        </div>

        <div className="w-full flex justify-center">{children}</div>
      </div>
    </div>
  );
}

