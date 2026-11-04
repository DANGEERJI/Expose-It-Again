import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export function CtaBand() {
  return (
    <section className="py-16 md:py-20 border-b border-line bg-[radial-gradient(ellipse_at_bottom,rgba(255,122,26,0.1)_0%,transparent_70%)]">
      <div className="max-w-[100rem] mx-auto px-[clamp(1rem,2vw,2.5rem)] text-center space-y-6">
        <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-fg">
          Your street. Your city. Your voice.
        </h2>
        <p className="text-fg-muted text-base max-w-xl mx-auto">
          Start reporting and organizing community solutions for everyday civic challenges.
        </p>
        <div className="pt-2">
          <Link href="/register">
            <Button variant="primary" size="lg">
              Get started
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

