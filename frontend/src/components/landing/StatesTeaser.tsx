"use client";

import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

const IndiaMap = dynamic(
  () => import("@/components/map/IndiaMap").then((mod) => mod.IndiaMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full aspect-[500/580] flex items-center justify-center p-2">
        <Skeleton className="w-full h-full rounded-[--radius-card]" />
      </div>
    ),
  }
);

export function StatesTeaser() {
  return (
    <section className="py-16 md:py-24 border-b border-line">
      <div className="max-w-[100rem] mx-auto px-[clamp(1rem,2vw,2.5rem)] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-5 flex flex-col items-start gap-5 text-left">
          <span className="text-xs font-semibold tracking-wider uppercase text-accent">
            Geographic Coverage
          </span>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-fg">
            See your state
          </h2>
          <p className="text-fg-muted text-[15px] leading-relaxed">
            Every issue is anchored to its state boundary across all 36 States and Union Territories. Filter civic concerns statewide or zoom into your local street.
          </p>
          <div className="pt-2">
            <Link href="/register">
              <Button variant="secondary" size="md">
                Create an account to explore
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 flex justify-center items-center">
          <div className="w-full max-w-[28rem] p-4 bg-surface border border-line rounded-[--radius-card] flex items-center justify-center overflow-hidden">
            <IndiaMap mode="static" />
          </div>
        </div>
      </div>
    </section>
  );
}

