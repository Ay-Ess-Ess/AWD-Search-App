/**
 * Saves what a page looked like (a screenshot and its text) under
 * .worker-data/diagnostics, so a sign-in step that went differently than
 * expected can be checked and the worker fixed. Password fields show as dots
 * on a screenshot; nothing typed is saved.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { WORKER_CONFIG } from "./config";

const MAX_TEXT = 40_000;

export async function saveDiagnostics(page: Page, label: string): Promise<void> {
  const folder = join(
    WORKER_CONFIG.dataDir,
    "diagnostics",
    `${new Date().toISOString().replaceAll(":", "-")}-${label}`,
  );
  try {
    await mkdir(folder, { recursive: true });
    await page.screenshot({ path: join(folder, "page.png"), fullPage: false });
    const text = await page.locator("body").innerText({ timeout: 2_000 });
    await writeFile(join(folder, "page.txt"), `${page.url()}\n\n${text.slice(0, MAX_TEXT)}`);
  } catch {
    // Diagnostics must never break a search.
  }
}
