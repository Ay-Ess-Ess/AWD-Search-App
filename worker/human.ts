/**
 * Human-like browser interactions: variable-speed typing, random mouse
 * movements, and gradual scrolling. Everything is best-effort — a closed or
 * navigated-away page just skips the action.
 */
import type { Locator, Page } from "@playwright/test";
import { sleep } from "./united/page-verdict";

/** Uniform random integer in [min, max]. */
function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Types text one character at a time with a random inter-key delay, the way a
 * person would. The locator is clicked first so the field is focused.
 */
export async function typeHuman(locator: Locator, text: string): Promise<void> {
  await locator.click({ delay: rand(40, 80) }).catch(() => undefined);
  await sleep(rand(100, 250));
  for (const char of text) {
    await locator.pressSequentially(char).catch(() => undefined);
    await sleep(rand(55, 155));
  }
}

/**
 * Moves the mouse cursor to a random spot inside the viewport. Curved path
 * via Playwright's `steps` option so the trajectory looks natural. No-ops
 * silently when the page is gone.
 */
export async function moveMouseRandom(page: Page): Promise<void> {
  const vp = page.viewportSize() ?? { width: 1280, height: 720 };
  const x = rand(80, vp.width - 80);
  const y = rand(80, vp.height - 80);
  await page.mouse.move(x, y, { steps: rand(8, 20) }).catch(() => undefined);
}

/**
 * Scrolls down in small random steps instead of jumping straight to the
 * bottom, so the page looks like someone reading through results. Best-effort.
 */
export async function scrollHuman(page: Page): Promise<void> {
  const totalHeight = await page
    .evaluate(() => document.body.scrollHeight)
    .catch(() => 0);
  if (totalHeight === 0) return;
  const steps = rand(2, 4);
  for (let i = 1; i <= steps; i++) {
    const target = Math.floor((totalHeight / steps) * i);
    await page
      .evaluate((y: number) => window.scrollTo({ top: y, behavior: "smooth" }), target)
      .catch(() => undefined);
    await sleep(rand(150, 400));
  }
}
