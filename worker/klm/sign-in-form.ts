/**
 * Types a saved Flying Blue sign-in into KLM's login box, the way a person would,
 * and submits. Best-effort and never throws — if KLM does not show the fields, or
 * shows them differently, or blocks the automated browser, the account's window
 * simply stays open for the person to finish by hand.
 *
 * ⚠️ SPECULATIVE selectors. Flying Blue's login is login-gated and not documented;
 * the fields, the one-time-code screen and the error wording below are best
 * guesses, to be confirmed against a real screen. Mirrors
 * worker/aircanada/sign-in-form.ts.
 *
 * KLM signs a member in with a Flying Blue number (or linked email) and a
 * password, and may then ask for a one-time code sent to the member — that code
 * is always the person's to enter here.
 */
import type { Locator, Page } from "@playwright/test";
import type { FillOutcome } from "../connectors/types";
import type { AccountCredentials } from "../credentials";
import { typeHuman } from "../human";
import { quote, sleep } from "../util";

const FIELD_WAIT_MS = 10_000;
const STEP_SETTLE_MS = 1_200;

/** The Flying Blue login dialog when KLM marks it as one, otherwise the whole page. */
async function root(page: Page): Promise<Locator | Page> {
  const dialog = page
    .getByRole("dialog")
    .filter({ hasText: /flying blue|klm|log ?in|sign ?in/i })
    .first();
  return (await dialog.count().catch(() => 0)) > 0 ? dialog : page;
}

/** The "Flying Blue number / email" field, by label first, then fallbacks. */
function userField(where: Locator | Page): Locator {
  return where
    .getByLabel(/flying blue (number|#|member)|email|username/i)
    .or(where.locator('input[type="email"]'))
    .or(where.locator('input[autocomplete="username"]'))
    .or(where.locator('input[name*="flyingblue" i], input[id*="flyingblue" i]'))
    .or(where.locator('input[name*="user" i], input[id*="user" i]'))
    .first();
}

function passwordField(where: Locator | Page): Locator {
  return where
    .getByLabel(/password/i)
    .or(where.locator('input[type="password"]'))
    .or(where.locator('input[autocomplete="current-password"]'))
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

/** KLM's words when it wants the one-time code it sent. UNCONFIRMED wording. */
const OTP_PROMPT =
  /one-?time (code|passcode|pin)|verification code|security code|enter the code|we (sent|texted|emailed)|code we sent|check your (email|phone|text|messages)|verify your identity/i;

/** KLM's inline error when the sign-in is wrong. Conservative on purpose. UNCONFIRMED. */
const SIGN_IN_ERROR =
  /does ?n'?t match|do(es)? not match|incorrect (email|password|flying blue|membership)|(email|password|flying blue number).{0,20}(is )?(incorrect|invalid|wrong)|not recognize|unable to (log|sign) (you )?in|couldn'?t (log|sign) you in/i;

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
    .first();
}

/** True when KLM is on its one-time-code screen. `text` is the page text already read. */
export async function otpRequested(page: Page, text: string): Promise<boolean> {
  const where = await root(page);
  if (await visible(where.locator('input[autocomplete="one-time-code"]').first(), 250)) {
    return true;
  }
  if (!OTP_PROMPT.test(text)) return false;
  return visible(codeField(where), 250);
}

/** KLM's inline sign-in error (a wrong password, say), or null when there is none. */
export function signInErrorText(text: string): string | null {
  return SIGN_IN_ERROR.test(text) ? quote(text, SIGN_IN_ERROR) : null;
}

/** How entering the one-time code ended. */
export type CodeOutcome = "submitted" | "no_field" | "error";

/** Types the one-time code into KLM's box and submits it. Best-effort, never throws. */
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

/**
 * KLM first shows a small "Flying Blue Miles — Log in to your Flying Blue account
 * to book a ticket with Miles" prompt (a dialog with a "Log in" button but no
 * fields) the moment Book-with-Miles is on while signed out. Click through it to
 * open the real sign-in form. Best-effort, never throws. Confirmed from a window.
 */
async function advanceToSignInForm(page: Page): Promise<void> {
  // Already on the form (a field is showing)? Then there is no prompt to pass.
  if (await visible(passwordField(page), 400)) return;
  if (await visible(userField(page), 400)) return;
  const prompt = page
    .getByRole("dialog")
    .filter({
      hasText: /flying blue miles|log ?in to (your )?flying blue|book (a )?ticket with miles/i,
    })
    .first();
  const button =
    (await prompt.count().catch(() => 0)) > 0
      ? prompt.getByRole("button", { name: /^\s*(log ?in|sign ?in|continue)\b/i }).first()
      : page.getByRole("button", { name: /^\s*(log ?in|sign ?in)\b/i }).first();
  if (!(await visible(button, 1_500))) return;
  await button.click({ timeout: 2_500 }).catch(() => undefined);
  // The real form may load on its own route; wait for a field before filling.
  await Promise.race([
    visible(userField(page), FIELD_WAIT_MS),
    visible(passwordField(page), FIELD_WAIT_MS),
  ]);
}

/**
 * KLM's default sign-in on identity.airfranceklm.com is passwordless (enter the
 * e-mail, it sends a code). When a saved password is on file, switch to the
 * password form via the "Log in with your password instead?" link so no one-time
 * code round-trip is needed. Best-effort, never throws.
 */
async function preferPasswordLogin(page: Page): Promise<void> {
  if (await visible(passwordField(page), 400)) return; // already the password form
  const name = /password instead|log ?in with (your )?password|use (your )?password/i;
  const link = page
    .getByRole("link", { name })
    .or(page.getByRole("button", { name }))
    .first();
  if (!(await visible(link, 1_000))) return;
  await link.click({ timeout: 2_000 }).catch(() => undefined);
  await visible(passwordField(page), FIELD_WAIT_MS);
}

export async function autoFillSignIn(page: Page, creds: AccountCredentials): Promise<FillOutcome> {
  try {
    // KLM may show a "Log in to book with Miles" prompt first; click through it.
    await advanceToSignInForm(page);
    // Prefer the e-mail + password form over the passwordless (code) one.
    await preferPasswordLogin(page);
    const where = await root(page);
    const user = userField(where);

    // KLM may show the Flying Blue number/email and password together, or the
    // identifier first with a "Continue". Fill the identifier when one is shown.
    const userStep =
      (await visible(user, STEP_SETTLE_MS)) && (await user.isEditable().catch(() => false));
    if (userStep) {
      await typeHuman(user, creds.email);
      await sleep(300 + Math.floor(Math.random() * 300));
    }

    const password = passwordField(where);
    if (!(await visible(password, STEP_SETTLE_MS))) {
      // Password not shown yet: a two-step form. Advance from the identifier.
      if (userStep) {
        await submitStep(where, user, /continue|next/i);
        await sleep(STEP_SETTLE_MS);
      }
    }
    const passwordNow = passwordField(where);
    if (!(await visible(passwordNow, FIELD_WAIT_MS))) {
      return userStep ? "email_only" : "no_form";
    }
    await typeHuman(passwordNow, creds.password);
    await sleep(300 + Math.floor(Math.random() * 400));
    await submitStep(where, passwordNow, /log ?in|sign ?in|continue/i);
    return "filled";
  } catch (error) {
    console.error("Auto sign-in could not complete; falling back to signing in by hand:", error);
    return "error";
  }
}
