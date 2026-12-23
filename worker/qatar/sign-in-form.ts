/**
 * Types a saved Privilege Club sign-in into Qatar's login box, the way a person
 * would, and submits. Best-effort and never throws — if Qatar does not show the
 * fields, or shows them differently, or blocks the automated browser, the
 * account's window simply stays open for the person to finish by hand.
 *
 * ⚠️ SPECULATIVE selectors. Qatar's Privilege Club login is login-gated and not
 * documented; the fields, the one-time-code screen and the error wording below
 * are best guesses, to be confirmed against a real screen. Mirrors
 * worker/united/sign-in-form.ts.
 *
 * Qatar signs a member in with a Privilege Club number (or linked email) and a
 * password, and may then ask for a one-time code sent to the member's email or
 * phone — that code is always the person's to enter here.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { WORKER_CONFIG } from "../config";
import type { FillOutcome } from "../connectors/types";
import type { AccountCredentials } from "../credentials";
import { typeHuman } from "../human";
import { quote, sleep } from "../util";
import { loginSurface } from "./surface";

const FIELD_WAIT_MS = 10_000;
const STEP_SETTLE_MS = 1_200;
/** How long to wait for the login popup after clicking "Log in". */
const POPUP_WAIT_MS = 8_000;

/**
 * The window and element to drive for the sign-in. Qatar's login is a popup
 * window, so resolve that first (see ./surface); within it, the dialog when
 * Qatar marks one, otherwise the whole window.
 */
async function root(page: Page): Promise<Locator | Page> {
  const surface = loginSurface(page);
  const dialog = surface
    .getByRole("dialog")
    .filter({ hasText: /privilege club|log ?in|sign ?in/i })
    .first();
  return (await dialog.count().catch(() => 0)) > 0 ? dialog : surface;
}

/**
 * The "Email address or membership number" field (Qatar's exact label), by label
 * and placeholder first, then fallbacks. Confirmed against the real Privilege
 * Club login popup. `visible: true` is essential: Qatar renders a hidden twin of
 * this input (a mobile/desktop pair), and without the filter `.first()` can land
 * on the hidden one, so the email is never typed and only the password goes in.
 */
function userField(where: Locator | Page): Locator {
  // Match ONLY the login's "…or membership number" box, never a bare "email"
  // field: Qatar's pages carry a newsletter email box, and the broad match made
  // the worker try to sign in on an already signed-in page (see signInBoxVisible).
  return where
    .getByLabel(/email address or membership|membership number|privilege club/i)
    .or(where.getByPlaceholder(/email address or membership|membership number/i))
    .or(where.locator('input[autocomplete="username"]'))
    .filter({ visible: true })
    .first();
}

/**
 * Qatar's booking pages open in cash mode behind a "Log in" button, which opens
 * the Privilege Club login in a SEPARATE popup window. This clicks that button
 * and returns the popup (or the page, if the form came up in place or is already
 * showing) so the caller fills the right window. Best-effort, never throws.
 */
export async function openLogin(page: Page): Promise<Page> {
  // A login popup may already be open (Qatar auto-opens it on redemption pages),
  // or need the "Log in" button. Watch for a popup throughout, and click the
  // button when there is one; whichever wins, the popup is the surface to fill.
  const existing = loginSurface(page);
  if (existing !== page) return existing;
  const popup = page
    .context()
    .waitForEvent("page", { timeout: POPUP_WAIT_MS })
    .catch(() => null);
  // Already an in-page form? (A different Qatar layout.) Use the page itself.
  if (!(await visible(userField(page), 600)) && !(await visible(passwordField(page), 400))) {
    const button = page
      .getByRole("button", { name: /log\s?in|sign\s?in/i })
      .or(page.getByRole("link", { name: /log\s?in|sign\s?in/i }))
      .first();
    if (await visible(button, 6_000)) {
      await button.click({ timeout: 5_000 }).catch(() => undefined);
    }
  }
  const surface = (await popup) ?? loginSurface(page);
  if (surface !== page) {
    await surface.waitForLoadState("domcontentloaded").catch(() => undefined);
    await surface.bringToFront().catch(() => undefined);
  }
  await sleep(STEP_SETTLE_MS);
  return surface;
}

/** Saves the sign-in window's HTML so the real form can be read, when capture is on. */
async function captureLoginHtml(surface: Page): Promise<void> {
  if (!WORKER_CONFIG.capture) return;
  try {
    const dir = join(WORKER_CONFIG.dataDir, "captures");
    await mkdir(dir, { recursive: true });
    const file = join(dir, `qatar-login-${new Date().toISOString().replaceAll(":", "-")}.html`);
    await writeFile(file, await surface.content(), "utf8");
    console.error(`Qatar sign-in form not found; saved the page to ${file}.`);
  } catch {
    // Best-effort diagnostic.
  }
}

function passwordField(where: Locator | Page): Locator {
  return where
    .getByLabel(/password/i)
    .or(where.locator('input[type="password"]'))
    .or(where.locator('input[autocomplete="current-password"]'))
    .filter({ visible: true }) // Skip Qatar's hidden twin of the field (see userField).
    .first();
}

async function visible(locator: Locator, timeout: number): Promise<boolean> {
  return locator
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
}

/** Clicks the matching button inside the dialog, or presses Enter in the field. */
async function submitStep(where: Locator | Page, field: Locator, label: RegExp): Promise<void> {
  const clicked = await where
    .getByRole("button", { name: label })
    .first()
    .click({ timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (!clicked) await field.press("Enter").catch(() => undefined);
}

/** Qatar's words when it wants the one-time code it sent. UNCONFIRMED wording. */
const OTP_PROMPT =
  /one-?time (code|passcode|pin)|verification code|security code|enter the code|we (sent|texted|emailed)|code we sent|check your (email|phone|text|messages)|verify your identity/i;

/** Qatar's inline error when the sign-in is wrong. Conservative on purpose. UNCONFIRMED. */
const SIGN_IN_ERROR =
  /does ?n'?t match|do(es)? not match|incorrect (username|password|privilege club|membership)|(username|password|membership number).{0,20}(is )?(incorrect|invalid|wrong)|not recognd?ize|unable to (log|sign) (you )?in|couldn'?t (log|sign) you in/i;

/** The one-time-code field, by the most specific hints first, never the password box. */
function codeField(where: Locator | Page): Locator {
  return where
    .locator('input[autocomplete="one-time-code"]')
    .or(where.getByLabel(/code|passcode|otp/i))
    .or(where.locator('input[name*="otp" i], input[id*="otp" i]'))
    .or(
      where.locator(
        'input[name*="code" i]:not([type="password"]), input[id*="code" i]:not([type="password"])',
      ),
    )
    .or(where.locator('input[inputmode="numeric"], input[type="tel"]'))
    .filter({ visible: true }) // Skip Qatar's hidden twin of the field (see userField).
    .first();
}

/** True when Qatar is on its one-time-code screen. `text` is the page text already read. */
export async function otpRequested(page: Page, text: string): Promise<boolean> {
  const where = await root(page);
  if (await visible(where.locator('input[autocomplete="one-time-code"]').first(), 250)) {
    return true;
  }
  if (!OTP_PROMPT.test(text)) return false;
  return visible(codeField(where), 250);
}

/** Qatar's inline sign-in error (a wrong password, say), or null when there is none. */
export function signInErrorText(text: string): string | null {
  return SIGN_IN_ERROR.test(text) ? quote(text, SIGN_IN_ERROR) : null;
}

/** How entering the one-time code ended. */
export type CodeOutcome = "submitted" | "no_field" | "error";

/** Types the one-time code into Qatar's box and submits it. Best-effort, never throws. */
export async function fillOtp(page: Page, code: string): Promise<CodeOutcome> {
  try {
    const where = await root(page);
    const field = codeField(where);
    if (!(await visible(field, FIELD_WAIT_MS))) return "no_field";
    await typeHuman(field, code);
    await sleep(300 + Math.floor(Math.random() * 300));
    await submitStep(where, field, /verify|confirm|continue|submit|sign ?in|log ?in|next/i);
    return "submitted";
  } catch (error) {
    console.error("Entering the one-time code could not complete:", error);
    return "error";
  }
}

export async function autoFillSignIn(page: Page, creds: AccountCredentials): Promise<FillOutcome> {
  try {
    // The form opens in a popup behind the "Log in" button; open it if no field
    // shows yet, then act on whichever window holds it (see ./surface).
    let where = await root(page);
    if (!(await visible(userField(where), 500)) && !(await visible(passwordField(where), 500))) {
      await openLogin(page);
      where = await root(page);
    }

    const user = userField(where);
    const userStep =
      (await visible(user, FIELD_WAIT_MS)) && (await user.isEditable().catch(() => false));
    if (userStep) {
      await typeHuman(user, creds.email);
      await sleep(300 + Math.floor(Math.random() * 300));
    }

    // Qatar's popup shows the email and password together (single step), but can
    // fall back to a two-step form where pressing "Log in" reveals the password.
    // So advance only when the password is not already on screen. The button is
    // "Log in" — anchored so it is never the popup's "Continue as a guest", which
    // would skip the sign-in.
    if (userStep && !(await visible(passwordField(where), STEP_SETTLE_MS))) {
      await submitStep(where, user, /^(log ?in|sign ?in|next)$/i);
      await sleep(STEP_SETTLE_MS);
      where = await root(page);
    }

    const password = passwordField(where);
    if (!(await visible(password, FIELD_WAIT_MS))) {
      await captureLoginHtml(loginSurface(page));
      return userStep ? "email_only" : "no_form";
    }
    await typeHuman(password, creds.password);
    await sleep(300 + Math.floor(Math.random() * 400));
    await submitStep(where, password, /^(log ?in|sign ?in)$/i);
    return "filled";
  } catch (error) {
    console.error("Auto sign-in could not complete; falling back to signing in by hand:", error);
    return "error";
  }
}
