"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * The current time for screens, refreshed every 30 seconds.
 *
 * Screens need "now" to decide which pricing rule is active and to print
 * ages such as "12 min. ago". Reading the clock directly while rendering
 * gives every component a slightly different time and never updates, so all
 * screens share this one ticking clock instead.
 *
 * Browser only: it is used by screens below the app shell, which never
 * render on the server.
 */

const TICK_MS = 30_000;

let currentMs = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function tick(): void {
  currentMs = Date.now();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (timer === undefined) {
    // The clock was paused while nothing was on screen: catch up first.
    currentMs = Date.now();
    timer = setInterval(tick, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function getSnapshot(): number {
  if (currentMs === 0) currentMs = Date.now();
  return currentMs;
}

export function useNow(): Date {
  const ms = useSyncExternalStore(subscribe, getSnapshot);
  return useMemo(() => new Date(ms), [ms]);
}
