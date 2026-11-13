/**
 * Signs in on United's own sign-in box with the saved member number (or
 * email) and password, and types a verification code when an admin gives one.
 *
 * Not confirmed against a real sign-in yet: the steps follow United's sign-in
 * box as it looked in November 2026 ("Email or MileagePlus® number", then a
 * password), and the wording United uses for a wrong password or a code
 * request is the usual phrasing. Every step saves a screenshot and the page
 * text under .worker-data/diagnostics, so the first real sign-in shows what
 * to adjust.
 */
import type { Page } from "@playwright/test";
import { saveDiagnostics } from "../diagnostics";
import type { Credentials } from "../secrets";
import {
  blockOnPage,
  pageText,
  quote,
  signInBoxVisible,
  sleep,
  type PageVerdict,
} from "./page-verdict";

export type SignInOutcome =
  | { kind: "signed_in" }
  | { kind: "code_needed"; message: string }
  | { kind: "refused"; message: string }
  | { kind: "blocked"; verdict: Extract<PageVerdict, { kind: "banned" | "machine_blocked" }> }
  | { kind: "unclear"; message: string };

const MEMBER_FIELD = /email or mileageplus/i;
const PASSWORD_FIELD = 'input[type="password"]';
const CODE_FIELD =
  'input[autocomplete="one-time-code"], input[name*="code" i], input[id*="code" i]';
const CODE_REQUEST =
  /verification code|one-time (pass)?code|security code|enter the code|we (just )?(sent|texted|emailed)|check your (email|phone|text messages)/i;
/**
 * United's generic error in the sign-in box. Seen in November 2026 right after
 * the member number, before any password was sent: United's protection
 * refusing the automated browser, not a problem with the account.
 */
const GENERIC_ERROR = /something went wrong/i;
const REFUSED =
  /incorrect|doesn['’]t match|does not match|not recognized|invalid (password|credentials|email|mileageplus)|couldn['’]t find|could not find|wrong password/i;

const FIELD_TIMEOUT_MS = 15_000;
const STEP_TIMEOUT_MS = 30_000;
const POLL_MS = 750;
/** The sign-in box must stay gone this long before the sign-in counts as done. */
const SETTLED_POLLS = 3;

async function visible(page: Page, selector: string): Promise<boolean> {
  return page
    .locator(selector)
    .first()
    .isVisible()
    .catch(() => false);
}

/**
 * Watches the page after a step until it shows what happened. `step` names
 * the step just taken: the member number (leads to the password field), the
 * password, or a verification code (where the code page stays visible until
 * United accepts the code, and a refusal means a wrong code).
 */
async function outcomeOf(
  page: Page,
  step: "member" | "password" | "code",
): Promise<SignInOutcome | "next"> {
  const deadline = Date.now() + STEP_TIMEOUT_MS;
  let settled = 0;
  while (Date.now() < deadline) {
    await sleep(POLL_MS);
    const text = await pageText(page);
    const block = await blockOnPage(page, text);
    if (block) return { kind: "blocked", verdict: block };
    if (GENERIC_ERROR.test(text)) {
      return {
        kind: "blocked",
        verdict: {
          kind: "machine_blocked",
          detail: quote(text, GENERIC_ERROR),
        },
      };
    }
    if (REFUSED.test(text)) {
      const message = quote(text, REFUSED);
      return step === "code" ? { kind: "code_needed", message } : { kind: "refused", message };
    }
    if (step !== "code" && (CODE_REQUEST.test(text) || (await visible(page, CODE_FIELD)))) {
      return { kind: "code_needed", message: quote(text, CODE_REQUEST) };
    }
    if (step === "member") {
      if (await visible(page, PASSWORD_FIELD)) return "next";
      continue;
    }
    const stillSigningIn =
      (await signInBoxVisible(page)) ||
      (await visible(page, PASSWORD_FIELD)) ||
      (step === "code" && (await visible(page, CODE_FIELD)));
    settled = stillSigningIn ? 0 : settled + 1;
    if (settled >= SETTLED_POLLS) return { kind: "signed_in" };
  }
  if (step === "code") {
    return { kind: "code_needed", message: "United did not accept the code." };
  }
  return { kind: "unclear", message: "United's sign-in did not finish in time." };
}

/** Signs in on a page that shows United's sign-in box. */
export async function signInOnPage(page: Page, credentials: Credentials): Promise<SignInOutcome> {
  const memberField = page.getByLabel(MEMBER_FIELD).first();
  try {
    await memberField.waitFor({ state: "visible", timeout: FIELD_TIMEOUT_MS });
  } catch {
    await saveDiagnostics(page, "sign-in-no-box");
    return { kind: "unclear", message: "United's sign-in box did not appear." };
  }
  await memberField.fill(credentials.memberId);
  await memberField.press("Enter");

  const afterMember = await outcomeOf(page, "member");
  await saveDiagnostics(page, "sign-in-after-member");
  if (afterMember !== "next") return afterMember;

  const passwordField = page.locator(PASSWORD_FIELD).first();
  await passwordField.fill(credentials.password);
  await passwordField.press("Enter");

  const result = await outcomeOf(page, "password");
  await saveDiagnostics(page, `sign-in-${result === "next" ? "unclear" : result.kind}`);
  return result === "next" ? { kind: "unclear", message: "" } : result;
}

/** Types the verification code United sent, on the page that asked for it. */
export async function submitCodeOnPage(page: Page, code: string): Promise<SignInOutcome> {
  const field = page.locator(CODE_FIELD).first();
  if (!(await field.isVisible().catch(() => false))) {
    await saveDiagnostics(page, "code-no-field");
    return { kind: "unclear", message: "United's code field was not found." };
  }
  await field.fill(code);
  await field.press("Enter");
  const result = await outcomeOf(page, "code");
  await saveDiagnostics(page, `code-${result === "next" ? "unclear" : result.kind}`);
  return result === "next" ? { kind: "unclear", message: "" } : result;
}
