"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { AlertCircle, RotateCcw } from "lucide-react";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { useStatesSummary } from "@/lib/hooks/useStatesSummary";
import { setUserPrefs } from "@/lib/prefs";
import { validateNextPath } from "@/lib/routes";
import { isValidStateCode } from "@/lib/geo/states";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { StateList } from "@/components/map/StateList";
import { Logo } from "@/components/ui/Logo";

// Dynamic import for IndiaMap to avoid SSR issues with d3/browser APIs
const IndiaMap = dynamic(
  () => import("@/components/map/IndiaMap").then((mod) => mod.IndiaMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full max-w-[500px] aspect-[500/580] flex items-center justify-center p-4">
        <Skeleton className="w-full h-full rounded-[--radius-card]" />
      </div>
    ),
  }
);

function PickStateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const selectedParam = searchParams.get("selected");

  const { data: currentUser } = useCurrentUser();
  const { countsByCode, isError, refetch } = useStatesSummary();

  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(
    selectedParam && isValidStateCode(selectedParam) ? selectedParam : null
  );

  const savePrefIfChecked = () => {
    if (dontShowAgain && currentUser?.userName) {
      setUserPrefs(currentUser.userName, { hideStatePicker: true });
    }
  };

  const handleSelectState = (code: string) => {
    if (!isValidStateCode(code)) return;
    setSelectedCode(code);
    savePrefIfChecked();
    // Choosing a state: explicit choice wins, `next` is dropped
    router.push(`/dashboard?state=${encodeURIComponent(code)}`);
  };

  const handleSkip = () => {
    savePrefIfChecked();
    // Skip: validated `next` if present, else /dashboard
    const safeNext = validateNextPath(nextParam);
    router.push(safeNext || "/dashboard");
  };

  return (
    <main className="min-h-screen w-full bg-canvas text-fg flex flex-col items-center py-10 px-4 md:px-6">
      {/* Visually hidden skip link (P4X-07) */}
      <a
        href="#state-list"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-accent focus:text-accent-fg focus:rounded-[--radius-control] focus:outline-none focus:shadow-lg font-medium text-xs tracking-wide"
      >
        Skip map, jump to state list
      </a>
      <div className="w-full max-w-3xl flex flex-col items-center text-center gap-6">
        {/* Brand Logo */}
        <Logo size="md" href="/" />

        {/* Title & Subtitle (Section 8.3 exact copy) */}
        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-fg">
            Where do you want to look first?
          </h1>
          <p className="text-sm md:text-base text-fg-muted max-w-md mx-auto">
            Pick a state to see its issues first. You can change this anytime.
          </p>
        </div>

        {/* Error notice if states summary API fails */}
        {isError && (
          <div
            role="status"
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-[--radius-control] bg-surface-2 border border-warning/40 text-xs text-fg-muted animate-in fade-in"
          >
            <AlertCircle className="w-4 h-4 text-warning shrink-0" />
            <span>Couldn&apos;t load issue counts.</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1 text-accent font-medium hover:underline focus-visible:outline-none"
            >
              <RotateCcw className="w-3 h-3" />
              Try again
            </button>
          </div>
        )}

        {/* India Map */}
        <div className="w-full flex justify-center py-2">
          <IndiaMap
            mode="select"
            counts={isError ? null : countsByCode}
            selectedCode={selectedCode}
            onSelect={handleSelectState}
          />
        </div>

        {/* Actions & Preference Checkbox */}
        <div className="w-full max-w-md flex flex-col items-center gap-4 pt-2">
          <div className="flex items-center gap-2.5 select-none">
            <input
              type="checkbox"
              id="hide-state-picker"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 rounded-[4px] border-line-strong bg-surface-2 text-accent accent-accent focus:ring-1 focus:ring-accent"
            />
            <label
              htmlFor="hide-state-picker"
              className="text-xs text-fg-muted hover:text-fg cursor-pointer"
            >
              Don&apos;t show this after login
            </label>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="md"
            className="w-full max-w-xs"
            onClick={handleSkip}
          >
            Skip for now
          </Button>

          {/* Searchable StateList fallback / keyboard path */}
          <div id="state-list" tabIndex={-1} className="w-full pt-4 border-t border-line/60 focus:outline-none">
            <StateList
              selectedCode={selectedCode}
              counts={isError ? null : countsByCode}
              onSelect={handleSelectState}
            />
          </div>
        </div>
      </div>
    </main>
  );
}

export default function PickStatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full flex items-center justify-center bg-canvas">
          <Skeleton className="w-64 h-8 rounded-[--radius-control]" />
        </div>
      }
    >
      <PickStateContent />
    </Suspense>
  );
}

