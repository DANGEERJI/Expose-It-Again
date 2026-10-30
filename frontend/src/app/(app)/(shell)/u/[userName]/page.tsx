"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { User } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export default function UserProfilePage() {
  const router = useRouter();

  return (
    <div className="py-12 flex justify-center">
      <EmptyState
        icon={User}
        title="This page is being built"
        description="User profiles are coming in Phase 6."
        actionLabel="Home"
        onAction={() => router.push("/dashboard")}
      />
    </div>
  );
}

