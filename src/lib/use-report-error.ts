"use client";

import { useCallback } from "react";
import { useToast } from "@/components/ui/toast";
import { useT } from "@/i18n";
import { errorMessage } from "@/lib/error-message";

/**
 * Returns a function that shows a failed change as a red toast.
 * Use it as the `onError` of a mutation: `mutate(input, { onError: reportError })`.
 */
export function useReportError(): (error: unknown) => void {
  const t = useT();
  const toast = useToast();
  return useCallback(
    (error: unknown) => toast.show({ title: errorMessage(t, error), tone: "danger" }),
    [t, toast],
  );
}
