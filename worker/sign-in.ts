/**
 * Signing an account in. The account's window opens on this computer on the
 * airline's sign-in page (its connector decides where — for United the award
 * results page for a sample flight, which shows the sign-in box). The worker
 * then types the saved email and password (through the connector) and, if the
 * airline asks for a one-time code, waits for someone to enter it in the admin
 * pop-up and types that too (submitSignInCode below). As soon as the airline
 * shows flights the account is ready and the window stays open for the searches.
 *
 * With no saved sign-in, nothing is typed and the window simply stays open for a
 * person to sign in by hand. A robot check or anything else the airline throws
 * up is always the person's to finish in the window.
 *
 * One worker runs every airline. Everything airline-specific is behind the
 * account's connector (see worker/connectors); this file holds the shared state
 * machine, the cooldowns and the one-time-code relay.
 */
import { hasLiveSearch } from "../src/core/award-search";
import {
  findAccount,
  listAccounts,
  machineBlock,
  markBanned,
  setMachineBlock,
  setState,
} from "./accounts";
import { WORKER_CONFIG } from "./config";
import { connectorFor } from "./connectors";
import {
  type AccountCredentials,
  credentialsForAccount,
  rememberCredentials,
} from "./credentials";
import { keepOpen, leaseTab, releaseTab } from "./sessions";
import { sleep } from "./util";

const POLL_MS = 1_000;
/** Shown while the airline is on its one-time-code screen, waiting for the code. */
const CODE_PROMPT_MESSAGE = "The airline sent a one-time code. Enter it to finish signing in.";
/**
 * How long after the window opens before a connector's post-sign-in search runs.
 * Long enough that auto-fill and the login redirect have settled, so it does not
 * fire while a sign-in is still in flight.
 */
const AFTER_SIGN_IN_GRACE_MS = 10_000;

const waiting = new Set<string>();
/** One-time codes someone entered in the admin pop-up, waiting to be typed in. */
const pendingCodes = new Map<string, string>();

export function isSigningIn(accountId: string): boolean {
  return waiting.has(accountId);
}

/**
 * Hands the worker a one-time code someone entered in the admin pop-up. True
 * when the account is in the middle of a sign-in (so the code will be used);
 * false otherwise, so the website can say the sign-in is no longer waiting.
 */
export function submitSignInCode(accountId: string, code: string): boolean {
  if (!waiting.has(accountId)) return false;
  pendingCodes.set(accountId, code);
  return true;
}

/** Takes (and removes) the code waiting for this account, or null when there is none. */
function takePendingCode(accountId: string): string | null {
  const code = pendingCodes.get(accountId);
  if (code === undefined) return null;
  pendingCodes.delete(accountId);
  return code;
}

async function waitForPerson(accountId: string): Promise<void> {
  const account = findAccount(accountId);
  const connector = account ? connectorFor(account.airlineCode) : null;
  if (!account || !connector) {
    // No connector for this airline: nothing the worker can drive by itself.
    await setState(accountId, "needs_sign_in");
    return;
  }
  const page = await leaseTab(accountId);
  keepOpen(accountId);
  await page.bringToFront().catch(() => undefined);
  // Saved email and password for this account, when there are any (pushed by
  // the website or in the local file); otherwise the person signs in by hand.
  const creds = await credentialsForAccount(account.id, account.label);
  const listener = connector.listenForFlightData(page, "sign-in");
  let problem: string | null = null;
  let autoFillTried = false;
  let codeAsked = false;
  let searchKicked = false;
  const startedAt = Date.now();
  try {
    await connector.openSignInPage(page);
    const deadline = Date.now() + WORKER_CONFIG.signInWaitMs;
    while (Date.now() < deadline && !page.isClosed()) {
      // Flight data means the results page loaded; for an airline that shows the
      // same page signed out (Qatar), confirm the session is live before calling
      // it ready, so signed-out cash fares never pass for a finished sign-in.
      if (listener.payloads.length > 0) {
        const stillSignedOut = connector.signedOut
          ? await connector.signedOut(page).catch(() => false)
          : false;
        if (!stillSignedOut) {
          await setState(accountId, "ready");
          keepOpen(accountId);
          return;
        }
      }
      const text = await connector.pageText(page);
      const block = await connector.blockOnPage(page, text);
      // A robot check is for the person to answer here; a lock or a refusal is recorded.
      if (block?.kind === "banned" && block.reason === "locked") {
        await markBanned(accountId, block.reason, block.message || null);
        return;
      }
      if (block?.kind === "machine_blocked") {
        await setMachineBlock({ since: new Date().toISOString(), detail: block.detail });
      }

      // Type the saved email and password once, as soon as the airline shows its
      // sign-in box. Best-effort: if it cannot, the window stays open for the
      // person to finish (and the airline may still ask for a one-time code).
      if (creds && !autoFillTried && (await connector.signInBoxVisible(page))) {
        autoFillTried = true;
        problem = null;
        await setState(accountId, "signing_in", "Signing in for you…");
        const outcome = await connector.autoFillSignIn(page, creds);
        if (outcome === "email_only") {
          problem = "Entered the sign-in; a one-time code may be next.";
          await setState(accountId, "signing_in", problem);
        }
        await sleep(POLL_MS);
        continue;
      }

      // The airline asked for the one-time code it sent. Mark the account so the
      // admin pop-up shows a code field, and type whatever someone enters there.
      if (creds && autoFillTried && (await connector.otpRequested(page, text))) {
        if (!codeAsked) {
          codeAsked = true;
          problem = null;
          await setState(accountId, "awaiting_code", CODE_PROMPT_MESSAGE);
        }
        const code = takePendingCode(accountId);
        if (code !== null) {
          await setState(accountId, "signing_in", "Entering the code…");
          await connector.fillOtp(page, code);
          // Let a wrong code ask again; a right one moves the airline on to flights.
          codeAsked = false;
        }
        await sleep(POLL_MS);
        continue;
      }

      // After the password went in, the airline may show an inline error (a wrong
      // password, say). Surface it and stop so the person can fix it.
      if (creds && autoFillTried) {
        const errorText = connector.signInErrorText(text);
        if (errorText !== null) {
          await setState(accountId, "needs_sign_in", errorText);
          return;
        }
      }

      // Signed in, but not on a results page yet? Some airlines (KLM) sign in away
      // from the results — on a separate identity site — so there is no flight data
      // to prove "ready". Run the connector's post-sign-in step once to load the
      // results. Only when clearly signed in (and so also when the account was
      // ALREADY signed in on opening): past the grace, no sign-in box, no code
      // screen, and the page is not showing a signed-out header.
      const runAfterSignIn = connector.afterSignIn;
      if (
        runAfterSignIn &&
        !searchKicked &&
        listener.payloads.length === 0 &&
        Date.now() - startedAt > AFTER_SIGN_IN_GRACE_MS &&
        !(await connector.signInBoxVisible(page)) &&
        !(await connector.otpRequested(page, text)) &&
        !(connector.signedOut ? await connector.signedOut(page) : false)
      ) {
        searchKicked = true;
        await setState(accountId, "signing_in", "Loading your Miles search…");
        await runAfterSignIn(page).catch((error: unknown) => {
          console.error("Post-sign-in search could not start:", error);
        });
        await sleep(POLL_MS);
        continue;
      }

      const shown = connector.genericErrorText(text);
      if (shown !== problem) {
        problem = shown;
        await setState(accountId, "signing_in", problem);
      }
      await sleep(POLL_MS);
    }
    await setState(accountId, "needs_sign_in", problem);
  } finally {
    pendingCodes.delete(accountId);
    listener.stop();
    releaseTab(accountId, page);
  }
}

/**
 * Opens (or brings forward) the account's window and starts signing in, and
 * returns at once. When `creds` are given (pushed from the website), they are
 * kept for this account so the worker can also sign it in again by itself.
 */
export async function startSignIn(accountId: string, creds?: AccountCredentials): Promise<void> {
  // Only airlines with live search have a sign-in the worker can drive. For any
  // other airline the account is just kept, so signing in does nothing.
  const account = findAccount(accountId);
  if (account && !hasLiveSearch(account.airlineCode)) return;
  if (creds) rememberCredentials(accountId, creds);
  if (waiting.has(accountId)) return;
  waiting.add(accountId);
  pendingCodes.delete(accountId);
  await setState(accountId, "signing_in");
  void waitForPerson(accountId)
    .catch(async (error: unknown) => {
      console.error("Sign-in window failed:", error);
      await setState(accountId, "needs_sign_in");
    })
    .finally(() => waiting.delete(accountId));
}

/** The least time between two sign-ins the worker starts by itself for one account. */
const AUTO_SIGN_IN_COOLDOWN_MS = 5 * 60_000;
/** How long a search waits for an on-demand sign-in before giving up for now. */
const AUTO_SIGN_IN_WAIT_MS = 90_000;
const lastAutoSignIn = new Map<string, number>();

/** True when this account was signed in by the worker within the cooldown. */
function inCooldown(accountId: string): boolean {
  return Date.now() - (lastAutoSignIn.get(accountId) ?? 0) < AUTO_SIGN_IN_COOLDOWN_MS;
}

function markAutoSignIn(accountId: string): void {
  lastAutoSignIn.set(accountId, Date.now());
}

/**
 * Signs an account in again by itself after the airline signs it out (in the
 * background), but only when there is a saved sign-in, the account is not
 * banned, the whole computer is not blocked, and it was not tried in the last
 * few minutes (so an airline block can never turn into a sign-in loop). Otherwise
 * it leaves the account for an admin to sign in by hand.
 */
export async function maybeAutoSignIn(accountId: string): Promise<void> {
  const account = findAccount(accountId);
  if (!account || account.state === "banned" || machineBlock() !== null) return;
  if (!hasLiveSearch(account.airlineCode)) return;
  if (inCooldown(accountId)) return;
  if (!(await credentialsForAccount(account.id, account.label))) return;
  markAutoSignIn(accountId);
  await startSignIn(accountId);
}

/** Waits for a sign-in already under way to settle, up to `ms`. True only if it reached ready. */
async function waitUntilReady(accountId: string, ms: number): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const account = findAccount(accountId);
    if (!account || account.state === "needs_sign_in" || account.state === "banned") return false;
    if (account.state === "ready") return true;
    await sleep(POLL_MS);
  }
  return false;
}

/**
 * Called when a search of one airline finds no signed-in account of that
 * airline. First it waits for any sign-in of the airline already under way (the
 * admin started one from the add-account pop-up, or a search just signed an
 * account back in), so the search does not give up while a login is seconds from
 * finishing. If none is running, it signs in, by itself, the account of the
 * airline that searched longest ago that has a saved sign-in and is only waiting
 * to be signed in, and waits a short while for it to be ready. The search then
 * uses it, so nobody has to press "Sign in" first.
 *
 * Nothing happens (and the search reports "no account" exactly as before) when
 * no sign-in is under way and no such account has a saved sign-in, the whole
 * computer is blocked, or the sign-in needs a person — a one-time code or the
 * airline's "Something went wrong". In that last case the account's window stays
 * open for a person to finish, and the next search picks it up once it is ready.
 */
export async function autoSignInForSearch(airlineCode: string): Promise<boolean> {
  if (machineBlock() !== null) return false;

  // A sign-in may already be running for this airline (the admin started one, or
  // a search just signed an account back in). Wait for it rather than giving up
  // on the search, and never start a second one on top of it. "awaiting_code"
  // counts too: it becomes ready the moment someone enters the code.
  const signingIn = listAccounts().find(
    (account) =>
      account.airlineCode === airlineCode &&
      hasLiveSearch(account.airlineCode) &&
      (account.state === "signing_in" || account.state === "awaiting_code"),
  );
  if (signingIn) return waitUntilReady(signingIn.id, AUTO_SIGN_IN_WAIT_MS);

  const candidates = listAccounts()
    .filter(
      (account) =>
        account.airlineCode === airlineCode &&
        hasLiveSearch(account.airlineCode) &&
        account.state === "needs_sign_in" &&
        !inCooldown(account.id),
    )
    .sort((a, b) => (a.lastSearchAt ?? "").localeCompare(b.lastSearchAt ?? ""));
  for (const candidate of candidates) {
    if (!(await credentialsForAccount(candidate.id, candidate.label))) continue;
    // Try the one account; signing in can take a while, so leave the rest for
    // the next search rather than chaining several long sign-ins here.
    markAutoSignIn(candidate.id);
    await startSignIn(candidate.id);
    return waitUntilReady(candidate.id, AUTO_SIGN_IN_WAIT_MS);
  }
  return false;
}

/**
 * Signs one account back in after a search found the airline had signed it out,
 * and waits for it to be ready, so the search can run again with a fresh session.
 *
 * The airline drops an account's session on its own after a while, but the
 * worker only learns this when a search lands on the sign-in box: by then its
 * state still says "ready". So the search signs the account straight back in
 * here (the sign-in itself proves the session is good again) and then retries.
 *
 * Unlike maybeAutoSignIn this ignores the cooldown — a search is actively
 * waiting for it — and the single retry in searchOnce is what stops a genuine
 * sign-out (the airline really blocking) from turning into a loop.
 */
export async function signInAgainForSearch(accountId: string): Promise<boolean> {
  const account = findAccount(accountId);
  if (!account || account.state === "banned" || machineBlock() !== null) return false;
  if (!hasLiveSearch(account.airlineCode)) return false;
  if (!(await credentialsForAccount(account.id, account.label))) return false;
  markAutoSignIn(accountId);
  await startSignIn(accountId);
  return waitUntilReady(accountId, AUTO_SIGN_IN_WAIT_MS);
}
