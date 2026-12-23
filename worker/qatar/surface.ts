/**
 * Which window holds Qatar's sign-in form right now.
 *
 * Qatar opens its Privilege Club login in a SEPARATE popup window
 * (`.../Privilege-Club/partner-login.html`), not an in-page box. Playwright sees
 * that popup as another `Page` in the account's browser context, so the fields
 * the worker must type into live there, not in the account's main window — the
 * reason a naive auto-fill types into an empty page and nothing happens.
 *
 * Each account has its own context (see worker/sessions.ts), so the only extra
 * page that appears during sign-in is this login popup. `loginSurface` returns
 * that popup when one is open, otherwise the page itself, so every sign-in step
 * can act on whichever window actually holds the form. Confirmed 2026-11-27.
 */
import type { Page } from "@playwright/test";

/** Qatar's login popup by its URL; the account's booking page never matches. */
const LOGIN_URL = /privilege-club|\blogin\b|sign-?in|\/auth\b/i;

/**
 * The window holding Qatar's login form: the login popup when one is open, else
 * the page itself. Synchronous and cheap — call it at the start of any step that
 * reads or fills the sign-in form. Matched by the login URL only: a stray window
 * that is NOT a login (e.g. a post-login redirect) must never be mistaken for
 * the sign-in form, or a signed-in search looks "signed out" and re-signs in.
 */
export function loginSurface(page: Page): Page {
  if (page.isClosed()) return page;
  const popup = page
    .context()
    .pages()
    .find((other) => other !== page && !other.isClosed() && LOGIN_URL.test(other.url()));
  return popup ?? page;
}

/**
 * Closes any lingering Privilege Club login popup. A search runs on an account
 * that is already signed in, so a login window still open at that point is stale
 * (left over from the sign-in) and would otherwise be read as "signed out",
 * wrongly triggering a re-sign-in. Best-effort, never throws. The session lives
 * in the window's cookies, not the popup, so closing it never signs the account out.
 */
export async function closeLoginPopups(page: Page): Promise<void> {
  if (page.isClosed()) return;
  for (const other of page.context().pages()) {
    if (other !== page && !other.isClosed() && LOGIN_URL.test(other.url())) {
      await other.close().catch(() => undefined);
    }
  }
}
