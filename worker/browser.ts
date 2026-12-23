/**
 * One Chrome window per United account. Each account keeps its own Chrome
 * profile folder, so United's session survives between searches and
 * restarts and the worker only signs in again when United asks.
 */
import { chromium, type BrowserContext, type Page } from "@playwright/test";
import { profileDir } from "./store";

export async function openAccountWindow(accountId: string): Promise<BrowserContext> {
  const context = await chromium.launchPersistentContext(profileDir(accountId), {
    channel: "chrome",
    headless: false,
    viewport: { width: 1280, height: 900 },
    // Strip default automation flags added by Playwright
    ignoreDefaultArgs: ["--enable-automation", "--enable-blink-features=AutomationControlled"],
    args: [
      "--disable-blink-features=AutomationControlled",
      "--disable-infobars",
      "--window-size=1280,900",
      "--disable-dev-shm-usage",
      "--disable-gpu",
    ],
  });

  // Inject script before any page scripts run to hide automation flags
  await context.addInitScript(() => {
    // Override navigator.webdriver to return false
    Object.defineProperty(navigator, "webdriver", {
      get: () => false,
    });

    // Mock window.chrome runtime properties (not in the DOM types).
    const win = window as Window & { chrome?: { runtime: Record<string, unknown> } };
    if (!win.chrome) {
      win.chrome = { runtime: {} };
    }

    // Mock languages to look like a standard user environment
    Object.defineProperty(navigator, "languages", {
      get: () => ["en-US", "en"],
    });
  });

  return context;
}

export async function firstPage(context: BrowserContext): Promise<Page> {
  return context.pages()[0] ?? (await context.newPage());
}