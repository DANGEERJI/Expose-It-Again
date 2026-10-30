"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export default function PostDetailPage() {
  const router = useRouter();

  return (
    <div className="py-12 flex justify-center">
      <EmptyState
        icon={FileText}
        title="This page is being built"
        description="Issue details and comments are coming in Phase 5."
        actionLabel="Home"
        onAction={() => router.push("/dashboard")}
      />
    </div>
  );
}

