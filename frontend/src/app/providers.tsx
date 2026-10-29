"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import axios from "axios";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000, // 30 seconds
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              if (failureCount >= 2) return false;
              // Never retry on client 4xx errors
              if (axios.isAxiosError(error) && error.response?.status) {
                const status = error.response.status;
                if (status >= 400 && status < 500) {
                  return false;
                }
              }
              return true;
            },
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        {children}
        <Toaster
          position="bottom-right"
          theme="dark"
          toastOptions={{
            duration: 3000,
            className:
              "!bg-surface !text-fg !border-line !shadow-[0_12px_40px_rgb(0_0_0_/_0.5)] !rounded-[--radius-control]",
            style: {
              background: "var(--color-surface)",
              color: "var(--color-fg)",
              border: "1px solid var(--color-line)",
            },
          }}
        />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

