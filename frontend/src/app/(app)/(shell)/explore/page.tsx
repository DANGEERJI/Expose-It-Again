"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export default function ExplorePage() {
  const router = useRouter();

  return (
    <div className="py-12 flex justify-center">
      <EmptyState
        icon={Compass}
        title="This page is being built"
        description="Explore features are coming soon."
        actionLabel="Home"
        onAction={() => router.push("/dashboard")}
      />
    </div>
  );
}

