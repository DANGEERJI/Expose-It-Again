import React from "react";
import { CATEGORIES } from "@/lib/categories";

export function CategoryGrid() {
  return (
    <section className="py-16 md:py-24 border-b border-line bg-surface/30">
      <div className="max-w-[100rem] mx-auto px-[clamp(1rem,2vw,2.5rem)] space-y-10">
        <div className="text-left max-w-xl">
          <span className="text-xs font-semibold tracking-wider uppercase text-accent">
            Civic Scope
          </span>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-fg mt-1">
            What you can report
          </h2>
          <p className="text-fg-muted text-sm md:text-base mt-2">
            Organized into dedicated civic categories to connect problems with resolution.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.value}
                className="p-4 bg-surface border border-line rounded-[--radius-card] flex items-center gap-3.5 transition-colors hover:border-line-strong"
              >
                <div
                  className="w-10 h-10 rounded-[--radius-control] flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${cat.color}24`,
                    borderColor: `${cat.color}4D`,
                    borderWidth: 1,
                  }}
                >
                  <Icon className="w-5 h-5" style={{ color: cat.color }} strokeWidth={1.75} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-fg">{cat.label}</span>
                  <span className="text-xs text-fg-subtle font-mono">{cat.value}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
