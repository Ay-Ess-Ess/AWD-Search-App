/**
 * One open Chrome window per signed-in account, reused by every search. A search
 * leases a tab in that window, runs there, and frees it; a slow search can run in
 * one tab while another search of the same account runs in a second tab, all
 * sharing the one sign-in (the window cap and the per-account cap limit how many
 * run at once). The window closes after the idle delay without searches (one hour
 * by default; an admin can change it in Admin → Accounts). The airline's session
 * stays in the account's Chrome profile, so the next search opens the window
 * again, usually still signed in.
 */
import type { BrowserContext, Page } from "@playwright/test";
import { idleMs, setWindowCloseTime, setWindowOpen } from "./accounts";
import { firstPage, openAccountWindow } from "./browser";

interface TabSlot {
  page: Page;
  busy: boolean;
}

interface Session {
  context: BrowserContext;
  /**
   * tabs[0] is the primary tab: the sign-in and session anchor, kept for the
   * life of the window. The rest are extra search tabs, opened on demand when
   * every tab is busy and closed again when their search frees them.
   */
  tabs: TabSlot[];
  timer: ReturnType<typeof setTimeout> | null;
}

const sessions = new Map<string, Session>();
const opening = new Map<string, Promise<Session>>();

function forget(accountId: string, session: Session): void {
  if (sessions.get(accountId) !== session) return;
  if (session.timer) clearTimeout(session.timer);
  sessions.delete(accountId);
  setWindowOpen(accountId, false);
}

async function open(accountId: string): Promise<Session> {
  const context = await openAccountWindow(accountId);
  const page = await firstPage(context);
  const session: Session = { context, tabs: [{ page, busy: false }], timer: null };
  sessions.set(accountId, session);
  setWindowOpen(accountId, true);
  context.on("close", () => forget(accountId, session));
  // Closing the primary tab by hand ends the whole session.
  page.on("close", () => void closeWindow(accountId));
  return session;
}

/** The account's live session, opening the window first when needed. */
async function ensureSession(accountId: string): Promise<Session> {
  const existing = sessions.get(accountId);
  if (existing && !existing.tabs[0].page.isClosed()) return existing;
  let pending = opening.get(accountId);
  if (!pending) {
    pending = open(accountId).finally(() => opening.delete(accountId));
    opening.set(accountId, pending);
  }
  return pending;
}

/** The account's primary tab, opening the window first when needed. */
export async function tabFor(accountId: string): Promise<Page> {
  return (await ensureSession(accountId)).tabs[0].page;
}

/**
 * Leases a free tab of the account's window for one piece of work (a search or a
 * sign-in), opening a new tab when every existing one is busy so an account can
 * run several searches at once (each tab shares the one sign-in). Always pair a
 * lease with releaseTab, e.g. in a finally block.
 */
export async function leaseTab(accountId: string): Promise<Page> {
  const session = await ensureSession(accountId);
  // Hold the window open while any tab is in use; keepOpen restarts the clock.
  if (session.timer) {
    clearTimeout(session.timer);
    session.timer = null;
  }
  const free = session.tabs.find((slot) => !slot.busy && !slot.page.isClosed());
  if (free) {
    free.busy = true;
    return free.page;
  }
  const page = await session.context.newPage();
  const slot: TabSlot = { page, busy: true };
  session.tabs.push(slot);
  // Closing an extra tab by hand just drops it; only the primary ends the session.
  page.on("close", () => {
    const current = sessions.get(accountId);
    if (current) current.tabs = current.tabs.filter((candidate) => candidate !== slot);
  });
  return page;
}

/** Frees a leased tab. Extra tabs are closed to save memory; the primary stays open. */
export function releaseTab(accountId: string, page: Page): void {
  const session = sessions.get(accountId);
  if (!session) return;
  const index = session.tabs.findIndex((slot) => slot.page === page);
  if (index < 0) return;
  session.tabs[index].busy = false;
  if (index > 0) {
    session.tabs.splice(index, 1);
    void page.close().catch(() => undefined);
  }
}

/** Starts the idle clock again: the window closes after idleMs without another search. */
export function keepOpen(accountId: string): void {
  const session = sessions.get(accountId);
  if (!session) return;
  if (session.timer) clearTimeout(session.timer);
  const closeAfter = idleMs();
  session.timer = setTimeout(() => void closeWindow(accountId), closeAfter);
  setWindowCloseTime(accountId, Date.now() + closeAfter);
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
