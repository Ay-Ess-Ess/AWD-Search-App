"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Runs `reset` when the screen is hidden by a navigation.
 *
 * Next.js keeps the last few pages alive in the background instead of
 * unmounting them, so an open dialog or side panel would still be open when
 * the person comes back. Call this with a function that closes it.
 */
export function useResetOnHide(reset: () => void): void {
  const latest = useRef(reset);

  useLayoutEffect(() => {
    latest.current = reset;
  });

  useLayoutEffect(() => {
    return () => latest.current();
  }, []);
}
