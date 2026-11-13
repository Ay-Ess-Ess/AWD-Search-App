/**
 * When United asks for a verification code, the account's Chrome window
 * stays open on that page until an admin types the code in the admin panel
 * (or until the request expires). This file holds those open windows.
 */
import type { BrowserContext, Page } from "@playwright/test";
import { setState } from "./accounts";

/** United's codes are short-lived; after this the window closes and a new sign-in asks again. */
const CODE_WAIT_MS = 10 * 60_000;

interface OpenRequest {
  context: BrowserContext;
  page: Page;
  timer: ReturnType<typeof setTimeout>;
}

const requests = new Map<string, OpenRequest>();

export function hasCodeRequest(accountId: string): boolean {
  return requests.has(accountId);
}

/** Keeps the window open for the code. */
export function holdForCode(accountId: string, context: BrowserContext, page: Page): void {
  const timer = setTimeout(() => {
    requests.delete(accountId);
    void context.close().catch(() => undefined);
    void setState(
      accountId,
      "needs_code",
      "The code request expired. Press “Sign in now” to get a new code.",
    );
  }, CODE_WAIT_MS);
  requests.set(accountId, { context, page, timer });
}

/** Hands the open window over to whoever types the code; null when there is none. */
export function takeCodeRequest(accountId: string): { context: BrowserContext; page: Page } | null {
  const request = requests.get(accountId);
  if (!request) return null;
  clearTimeout(request.timer);
  requests.delete(accountId);
  return { context: request.context, page: request.page };
}

/** Closes a waiting window, e.g. when the account is removed. */
export async function dropCodeRequest(accountId: string): Promise<void> {
  const request = takeCodeRequest(accountId);
  if (request) await request.context.close().catch(() => undefined);
}
