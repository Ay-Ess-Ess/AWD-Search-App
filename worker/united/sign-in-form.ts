/**
 * Types a saved email and password into United's sign-in box, the way a
 * person would, and clicks "Sign in". It is best-effort and never throws — if
 * United does not show the fields, or shows them differently, or blocks the
 * automated browser ("Something went wrong"), the account's window simply
 * stays open for the person to finish by hand, exactly as before.
 *
 * United shows the box in two shapes:
 *   - the full one, which asks for the email (or MileagePlus number) first,
 *     then "Continue", then the password; and
 *   - a shorter "returning member" one, which already knows the member (the
 *     MileagePlus number is filled and masked) and asks only for the password.
 * This helper handles both: it does the email step only when an editable email
 * field is shown, and otherwise goes straight to the password and signs in.
 *
 * United may then ask for a one-time code sent to the member's email or phone.
 * That code is always the person's to enter here; this helper stops once it
 * has pressed "Sign in".
 *
 * Everything is looked for inside United's sign-in dialog, so the page's own
 * top-bar "Sign in" link and any footer email box are never touched.
 */
import type { Locator, Page } from "@playwright/test";
import type { AccountCredentials } from "../credentials";
import { typeHuman } from "../human";
import { quote, sleep } from "./page-verdict";

/** How the attempt ended, for the account's status line. */
export type FillOutcome =
  | "filled" // email and password were typed and sent
  | "email_only" // email went in, but no password field appeared (United gated or asked a code)
  | "no_form" // the sign-in fields were not found
  | "error"; // something unexpected; the person takes over

const FIELD_WAIT_MS = 10_000;
const STEP_SETTLE_MS = 1_200;

/** The sign-in dialog when United marks it as one, otherwise the whole page. */
async function root(page: Page): Promise<Locator | Page> {
  const dialog = page
    .getByRole("dialog")
    .filter({ hasText: /sign in for the best experience/i })
    .first();
  return (await dialog.count().catch(() => 0)) > 0 ? dialog : page;
}

/**
 * The "Email or MileagePlus® number" field, by label first, then common
 * fallbacks. Password inputs are excluded so this never resolves to the
 * password box in the returning-member dialog (which has no email field).
 */
function emailField(where: Locator | Page): Locator {
  return where
    .getByLabel(/email or mileageplus|email or.*number|mileageplus.*number/i)
    .or(where.locator('input[type="email"]'))
    .or(where.locator('input[autocomplete="username"]'))
    .or(
      where.locator(
        'input[name*="mp" i]:not([type="password"]), input[id*="mp" i]:not([type="password"])',
      ),
    )
    .or(where.locator('input[name*="email" i], input[id*="email" i]'))
    .first();
}

function passwordField(where: Locator | Page): Locator {
  return where
    .getByLabel(/password/i)
    .or(where.locator('input[type="password"]'))
    .or(where.locator('input[autocomplete="current-password"]'))
    .first();
}

/** Waits until a locator is visible, returning false instead of throwing on timeout. */
async function visible(locator: Locator, timeout: number): Promise<boolean> {
  return locator
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
}

/**
 * Moves the sign-in on from a filled field: clicks the matching button inside
 * the dialog, or, if there is none, presses Enter in the field itself. A click
 * waits for the button to become enabled (United disables it until the field is
 * valid), so a password that was just typed is not submitted too early.
 */
async function submitStep(where: Locator | Page, field: Locator, label: RegExp): Promise<void> {
  const clicked = await where
    .getByRole("button", { name: label })
    .first()
    .click({ timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (!clicked) await field.press("Enter").catch(() => undefined);
}

/**
 * United's words when it wants the one-time code it sent to the member's email
 * or phone. Best-effort, like the rest: United's exact wording is unconfirmed,
 * so these are the usual phrasings and may need tuning against a real screen.
 */
const OTP_PROMPT =
  /one-?time (code|passcode|pin)|verification code|security code|enter the code|we (sent|texted|emailed)|code we sent|check your (email|phone|text|messages)|verify your identity/i;

/**
 * United's inline error when the email or password is wrong. Conservative on
 * purpose, so "something went wrong" (the browser-level block, handled
 * elsewhere) is not mistaken for a bad password. Unconfirmed wording.
 */
const SIGN_IN_ERROR =
  /does ?n'?t match|do(es)? not match|doesn'?t match our records|not recognize|that (password|email|mileageplus).{0,20}(incorrect|wrong|invalid)|(password|email|mileageplus number).{0,20}(is )?(incorrect|invalid)|unable to (sign|log) (you )?in|couldn'?t (sign|log) you in/i;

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

/**
 * True when United is on its one-time-code screen: either a dedicated
 * one-time-code field is shown, or United's wording asks for a code and some
 * code-like field is visible. `text` is the page text the caller already read.
 */
export async function otpRequested(page: Page, text: string): Promise<boolean> {
  const where = await root(page);
  if (await visible(where.locator('input[autocomplete="one-time-code"]').first(), 250)) {
    return true;
  }
  if (!OTP_PROMPT.test(text)) return false;
  return visible(codeField(where), 250);
}

/** United's inline sign-in error (a wrong password, say), or null when there is none. */
export function signInErrorText(text: string): string | null {
  return SIGN_IN_ERROR.test(text) ? quote(text, SIGN_IN_ERROR) : null;
}

/** How entering the one-time code ended. */
export type CodeOutcome =
  | "submitted" // the code was typed and sent
  | "no_field" // no code field was found (United may have already moved on)
  | "error"; // something unexpected; the person takes over

/** Types the one-time code into United's box and submits it. Best-effort, never throws. */
export async function fillOtp(page: Page, code: string): Promise<CodeOutcome> {
  try {
    const where = await root(page);
    const field = codeField(where);
    if (!(await visible(field, FIELD_WAIT_MS))) return "no_field";
    await typeHuman(field, code);
    await sleep(300 + Math.floor(Math.random() * 300));
    await submitStep(where, field, /verify|confirm|continue|submit|sign ?in|next/i);
    return "submitted";
  } catch (error) {
    console.error("Entering the one-time code could not complete:", error);
    return "error";
  }
}

export async function autoFillSignIn(page: Page, creds: AccountCredentials): Promise<FillOutcome> {
  try {
    const where = await root(page);
    const email = emailField(where);

    // The full dialog shows an editable email / MileagePlus field first; the
    // returning-member dialog already knows the member and shows only the
    // password. Do the email step only in the first case.
    const emailStep =
      (await visible(email, STEP_SETTLE_MS)) && (await email.isEditable().catch(() => false));
    if (emailStep) {
      await typeHuman(email, creds.email);
      await sleep(300 + Math.floor(Math.random() * 300));
      await submitStep(where, email, /continue|next/i);
      await sleep(STEP_SETTLE_MS);
    }

    const password = passwordField(where);
    if (!(await visible(password, FIELD_WAIT_MS))) {
      // No password field appeared: United gated the browser, wants a one-time
      // code first, or changed its form. The person finishes in the window.
      return emailStep ? "email_only" : "no_form";
    }
    // Type our own password even if United pre-filled a remembered one, so a
    // stale saved password is replaced, then sign in.
    await typeHuman(password, creds.password);
    await sleep(300 + Math.floor(Math.random() * 400));
    await submitStep(where, password, /sign ?in|log ?in|continue/i);
    return "filled";
  } catch (error) {
    console.error("Auto sign-in could not complete; falling back to signing in by hand:", error);
    return "error";
  }
}
