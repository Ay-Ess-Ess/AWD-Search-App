"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLayoutEffect, type ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { errorCode } from "@/core/errors";
import { AuthProvider } from "@/features/auth/auth-provider";
import { applyThemeChoice, readThemeChoice } from "@/lib/theme";

/**
 * Everything the whole app shares: the data cache, the signed-in session,
 * tooltips and toasts. Rendered once, by the root layout.
 */

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data stays "fresh" for a few seconds so moving between pages does
        // not reload everything, and reloads when the tab regains focus (for
        // example after coming back from an airline's site).
        staleTime: 10_000,
        // Retry once for unexpected failures only. "Forbidden" or "not found"
        // will not change by asking again.
        retry: (failureCount, error) => errorCode(error) === "unknown" && failureCount < 1,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

function getQueryClient(): QueryClient {
  // On the server every render gets its own cache; the browser keeps one.
  if (typeof window === "undefined") return createQueryClient();
  browserQueryClient ??= createQueryClient();
  return browserQueryClient;
}

/**
 * In development React may reset the attributes of <html>, which removes the
 * theme set by the inline script in the root layout. Putting it back before
 * paint is harmless in production.
 */
function ThemeKeeper() {
  useLayoutEffect(() => {
    applyThemeChoice(readThemeChoice());
  }, []);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      <AuthProvider>
        <TooltipProvider>
          <ToastProvider>{children}</ToastProvider>
        </TooltipProvider>
      </AuthProvider>
      <ThemeKeeper />
    </QueryClientProvider>
  );
}
