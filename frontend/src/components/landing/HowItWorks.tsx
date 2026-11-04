import React from "react";
import { MapPin, ThumbsUp, Compass } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";

export function HowItWorks() {
  const steps = [
    {
      step: "01",
      title: "Report",
      description: "Title, description, category and an exact map pin.",
      icon: MapPin,
    },
    {
      step: "02",
      title: "Rally",
      description: "Upvote and discuss issues with your local community.",
      icon: ThumbsUp,
    },
    {
      step: "03",
      title: "Discover",
      description: "Filter by state, category, distance or keyword.",
      icon: Compass,
    },
  ];

  return (
    <section className="py-16 md:py-24 border-b border-line">
      <div className="max-w-[100rem] mx-auto px-[clamp(1rem,2vw,2.5rem)] space-y-10">
        <div className="text-left max-w-xl">
          <span className="text-xs font-semibold tracking-wider uppercase text-accent">
            Workflow
          </span>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-fg mt-1">
            How it works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="relative overflow-hidden bg-surface flex flex-col justify-between">
                <div>
                  <div className="w-11 h-11 rounded-[--radius-control] bg-surface-2 border border-line flex items-center justify-center text-accent mb-4">
                    <Icon className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <CardHeader className="p-0 pb-2">
                    <span className="text-xs font-mono text-fg-subtle">
                      Step {item.step}
                    </span>
                    <CardTitle className="text-xl mt-0.5">{item.title}</CardTitle>
                  </CardHeader>
                  <CardDescription className="text-[15px] leading-relaxed">
                    {item.description}
                  </CardDescription>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

