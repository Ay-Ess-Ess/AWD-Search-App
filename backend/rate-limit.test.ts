import { describe, expect, it } from "vitest";
import { FixedWindows } from "./rate-limit";

describe("FixedWindows", () => {
  it("allows up to the limit, then blocks within the same window", () => {
    const windows = new FixedWindows(60_000);
    const now = 1_000;
    expect(windows.take("k", 3, now).ok).toBe(true);
    expect(windows.take("k", 3, now).ok).toBe(true);
    expect(windows.take("k", 3, now).ok).toBe(true);
    expect(windows.take("k", 3, now).ok).toBe(false); // the 4th is over
  });

  it("reports remaining, flooring at zero", () => {
    const windows = new FixedWindows(60_000);
    expect(windows.take("k", 2, 0).remaining).toBe(1);
    expect(windows.take("k", 2, 0).remaining).toBe(0);
    expect(windows.take("k", 2, 0).remaining).toBe(0); // stays at 0 while over
  });

  it("resets once the window has passed", () => {
    const windows = new FixedWindows(60_000);
    expect(windows.take("k", 1, 0).ok).toBe(true);
    expect(windows.take("k", 1, 30_000).ok).toBe(false); // same window
    expect(windows.take("k", 1, 60_000).ok).toBe(true); // window rolled over
  });

  it("counts each key independently", () => {
    const windows = new FixedWindows(60_000);
    expect(windows.take("a", 1, 0).ok).toBe(true);
    expect(windows.take("a", 1, 0).ok).toBe(false);
    expect(windows.take("b", 1, 0).ok).toBe(true); // b has its own budget
  });

  it("exposes resetAt as the window end", () => {
    const windows = new FixedWindows(60_000);
    expect(windows.take("k", 5, 1_000).resetAt).toBe(61_000);
    expect(windows.take("k", 5, 2_000).resetAt).toBe(61_000); // unchanged within the window
  });
});
