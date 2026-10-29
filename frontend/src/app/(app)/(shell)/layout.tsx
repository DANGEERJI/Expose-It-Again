import React from "react";
import { AppShell } from "@/components/shell/AppShell";

export interface ShellLayoutProps {
  children: React.ReactNode;
}

export default function ShellLayout({ children }: ShellLayoutProps) {
  return <AppShell>{children}</AppShell>;
}
