/**
 * One open Chrome window per signed-in account, reused by every search: a
 * search changes the search in the same tab instead of opening a new
 * window. A window closes after WORKER_CONFIG.idleMs without searches
 * (2 hours by default). United's session stays in the account's Chrome
 * profile, so the next search opens the window again, usually still signed in.
 */
import type { BrowserContext, Page } from "@playwright/test";
import { setWindowCloseTime } from "./accounts";
import { firstPage, openAccountWindow } from "./browser";
import { WORKER_CONFIG } from "./config";

interface Session {
  context: BrowserContext;
  page: Page;
  timer: ReturnType<typeof setTimeout> | null;
}

const sessions = new Map<string, Session>();
const opening = new Map<string, Promise<Session>>();

function forget(accountId: string, session: Session): void {
  if (sessions.get(accountId) !== session) return;
  if (session.timer) clearTimeout(session.timer);
  sessions.delete(accountId);
  setWindowCloseTime(accountId, null);
}

async function open(accountId: string): Promise<Session> {
  const context = await openAccountWindow(accountId);
  const page = await firstPage(context);
  const session: Session = { context, page, timer: null };
  sessions.set(accountId, session);
  context.on("close", () => forget(accountId, session));
  // Closing the tab by hand ends the session too.
  page.on("close", () => void closeWindow(accountId));
  return session;
}

/** The account's open tab, opening the window first when needed. */
export async function tabFor(accountId: string): Promise<Page> {
  const existing = sessions.get(accountId);
  if (existing && !existing.page.isClosed()) return existing.page;
  let pending = opening.get(accountId);
  if (!pending) {
    pending = open(accountId).finally(() => opening.delete(accountId));
    opening.set(accountId, pending);
  }
  return (await pending).page;
}

/** Starts the idle clock again: the window closes after idleMs without another search. */
export function keepOpen(accountId: string): void {
  const session = sessions.get(accountId);
  if (!session) return;
  if (session.timer) clearTimeout(session.timer);
  session.timer = setTimeout(() => void closeWindow(accountId), WORKER_CONFIG.idleMs);
  setWindowCloseTime(accountId, Date.now() + WORKER_CONFIG.idleMs);
}

export function hasWindow(accountId: string): boolean {
  return sessions.has(accountId);
}

export async function closeWindow(accountId: string): Promise<void> {
  const session = sessions.get(accountId);
  if (!session) return;
  forget(accountId, session);
  await session.context.close().catch(() => undefined);
}

/** Closes every window, e.g. when the worker stops. */
export async function closeAllWindows(): Promise<void> {
  await Promise.all([...sessions.keys()].map((accountId) => closeWindow(accountId)));
}
