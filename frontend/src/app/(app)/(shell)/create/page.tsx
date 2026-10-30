"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { PlusCircle } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export default function CreatePage() {
  const router = useRouter();

  return (
    <div className="py-12 flex justify-center">
      <EmptyState
        icon={PlusCircle}
        title="This page is being built"
        description="Issue creation is coming in Phase 6."
        actionLabel="Home"
        onAction={() => router.push("/dashboard")}
      />
    </div>
  );
}

