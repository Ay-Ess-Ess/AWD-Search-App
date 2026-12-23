/**
 * A small per-IP rate limiter for the standalone backend.
 *
 * Fixed one-minute windows, counted in memory, so it protects a SINGLE backend
 * instance — the launch topology (see docs/going-live.md; the worker-reconcile
 * state is in-process for the same reason). Run several instances and each
 * counts on its own: still useful, just looser. For a hard shared cap put a
 * reverse proxy or Redis in front.
 *
 * Wire it AFTER CORS (so browser preflights are never counted) and BEFORE the
 * routes (so auth and the worker are shielded from floods). See backend/main.ts.
 */
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context, MiddlewareHandler } from "hono";

export type RateRule = { bucket: string; limit: number };

type Slot = { count: number; resetAt: number };

/** Fixed-window counters keyed by `${bucket}:${ip}`. `now` is injected for tests. */
export class FixedWindows {
  private readonly slots = new Map<string, Slot>();
  private lastSweep = 0;

  constructor(private readonly windowMs: number) {}

  take(
    key: string,
    limit: number,
    now: number,
  ): { ok: boolean; remaining: number; resetAt: number } {
    // Drop expired keys roughly once per window so the map can't grow forever.
    if (now - this.lastSweep > this.windowMs) {
      for (const [k, slot] of this.slots) if (now >= slot.resetAt) this.slots.delete(k);
      this.lastSweep = now;
    }
    const slot = this.slots.get(key);
    if (slot === undefined || now >= slot.resetAt) {
      const resetAt = now + this.windowMs;
      this.slots.set(key, { count: 1, resetAt });
      return { ok: true, remaining: limit - 1, resetAt };
    }
    slot.count += 1;
    return {
      ok: slot.count <= limit,
      remaining: Math.max(0, limit - slot.count),
      resetAt: slot.resetAt,
    };
  }
}

/** The caller's address, preferring the proxy's forwarded headers (Fly/Railway). */
function clientIp(c: Context): string {
  const fly = c.req.header("fly-client-ip");
  if (fly) return fly.trim();
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Middleware. `classify` maps a request to the bucket + limit it counts against,
 * or null to skip it (e.g. OPTIONS). A limit of 0 or less disables that bucket.
 */
export function rateLimit(
  classify: (c: Context) => RateRule | null,
  windowMs = 60_000,
): MiddlewareHandler {
  const windows = new FixedWindows(windowMs);
  return async (c, next) => {
    const rule = classify(c);
    if (rule === null || rule.limit <= 0) return next();
    const now = Date.now();
    const { ok, remaining, resetAt } = windows.take(
      `${rule.bucket}:${clientIp(c)}`,
      rule.limit,
      now,
    );
    c.header("x-ratelimit-limit", String(rule.limit));
    c.header("x-ratelimit-remaining", String(remaining));
    if (ok) return next();
    c.header("retry-after", String(Math.ceil((resetAt - now) / 1000)));
    return c.json({ error: "rate_limited" }, 429);
  };
}
