"use client";

import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";

// Lazy-loaded decorative map with fallback glow
const IndiaOutlineMap = dynamic(
  () => import("@/components/landing/IndiaOutlineMap"),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="w-full h-full min-h-[350px] flex items-center justify-center relative overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,122,26,0.12)_0%,transparent_70%)]" />
      </div>
    ),
  }
);

export function Hero() {
  return (
    <section className="relative overflow-hidden py-12 md:py-20 border-b border-line">
      <div className="max-w-[120rem] mx-auto px-[clamp(1rem,2vw,2.5rem)] grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left Column: Copy & Actions */}
        <div className="lg:col-span-7 flex flex-col items-start gap-6 text-left z-10">
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tight leading-[1.1] text-fg">
            See the problem. <br />
            Pin it. <br />
            <span className="text-accent">Make it impossible to ignore.</span>
          </h1>

          <p className="text-base sm:text-lg text-fg-muted max-w-xl leading-relaxed">
            ExposeIt is a civic issue platform for India. Pin problems in your
            neighbourhood to a map, upvote the ones that matter, and explore
            reports by state, category or distance.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link href="/register">
              <Button variant="primary" size="lg">
                Get started
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="secondary" size="lg">
                Log in
              </Button>
            </Link>
          </div>
        </div>

        {/* Right Column: Decorative India map art */}
        <div className="lg:col-span-5 relative w-full flex items-center justify-center">
          <IndiaOutlineMap />
        </div>
      </div>
    </section>
  );
}

