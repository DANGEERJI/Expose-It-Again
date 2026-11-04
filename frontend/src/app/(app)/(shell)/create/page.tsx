import React from "react";
import type { Metadata } from "next";
import { PostForm } from "@/components/create/PostForm";

export const metadata: Metadata = {
  title: "Report an issue · ExposeIt",
  description: "Report a civic grievance or civic infrastructure issue to local authorities.",
};

export default function CreatePage() {
  return (
    <div className="w-full max-w-[40rem] mx-auto px-4 py-6 md:py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">
          Report an issue
        </h1>
        <p className="text-sm text-fg-muted mt-1">
          Share details of infrastructure, sanitation, or civic concerns in your area.
        </p>
      </div>

      <PostForm />
    </div>
  );
}
