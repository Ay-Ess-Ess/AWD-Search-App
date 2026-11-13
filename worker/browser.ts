/**
 * One Chrome window per United account. Each account keeps its own Chrome
 * profile folder, so United's session survives between searches and
 * restarts and the worker only signs in again when United asks.
 *
 * The window is the ordinary installed Chrome, opened by Playwright as it is.
 * Nothing here hides that it is automated.
 */
import { chromium, type BrowserContext, type Page } from "@playwright/test";
import { profileDir } from "./store";

export function openAccountWindow(accountId: string): Promise<BrowserContext> {
  return chromium.launchPersistentContext(profileDir(accountId), {
    channel: "chrome",
    headless: false,
    viewport: null,
    args: ["--window-size=1280,900"],
  });
}

export async function firstPage(context: BrowserContext): Promise<Page> {
  return context.pages()[0] ?? (await context.newPage());
}
