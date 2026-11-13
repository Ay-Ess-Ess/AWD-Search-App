/**
 * The one-time sign-in by hand. The account's window opens on this computer
 * on United's results page for a sample flight, which shows United's sign-in
 * box. A person signs in there, including any code or check United asks
 * for. As soon as United shows flights, the account is ready and the window
 * stays open for the searches. The worker never types anything into the
 * sign-in box and never stores a password.
 */
import { united } from "../src/core/airlines/united";
import type { LegQuery } from "../src/core/types";
import { markBanned, setMachineBlock, setState } from "./accounts";
import { WORKER_CONFIG } from "./config";
import { keepOpen, tabFor } from "./sessions";
import { listenForFlightData } from "./united/flight-data";
import { GENERIC_ERROR, blockOnPage, pageText, quote, sleep } from "./united/page-verdict";

const POLL_MS = 1_000;
const SAMPLE_DAYS_AHEAD = 30;

const waiting = new Set<string>();

export function isSigningIn(accountId: string): boolean {
  return waiting.has(accountId);
}

/** A flight that only serves to show United's sign-in box and then some prices. */
function sampleFlight(): LegQuery {
  const day = new Date(Date.now() + SAMPLE_DAYS_AHEAD * 24 * 60 * 60 * 1000);
  return {
    origin: "SFO",
    destination: "EWR",
    date: day.toLocaleDateString("en-CA"),
    cabin: "economy",
    passengers: 1,
  };
}

async function waitForPerson(accountId: string): Promise<void> {
  const page = await tabFor(accountId);
  keepOpen(accountId);
  await page.bringToFront().catch(() => undefined);
  const listener = listenForFlightData(page, "sign-in");
  let problem: string | null = null;
  try {
    await page.goto(united.buildSearchUrl(sampleFlight())).catch(() => undefined);
    const deadline = Date.now() + WORKER_CONFIG.signInWaitMs;
    while (Date.now() < deadline && !page.isClosed()) {
      if (listener.payloads.length > 0) {
        await setState(accountId, "ready");
        keepOpen(accountId);
        return;
      }
      const text = await pageText(page);
      const block = await blockOnPage(page, text);
      // A robot check is for the person to answer here; a lock or a refusal is recorded.
      if (block?.kind === "banned" && block.reason === "locked") {
        await markBanned(accountId, block.reason, block.message || null);
        return;
      }
      if (block?.kind === "machine_blocked") {
        await setMachineBlock({ since: new Date().toISOString(), detail: block.detail });
      }
      const shown = GENERIC_ERROR.test(text) ? quote(text, GENERIC_ERROR) : null;
      if (shown !== problem) {
        problem = shown;
        await setState(accountId, "signing_in", problem);
      }
      await sleep(POLL_MS);
    }
    await setState(accountId, "needs_sign_in", problem);
  } finally {
    listener.stop();
  }
}

/** Opens (or brings forward) the account's window for a person to sign in, and returns at once. */
export async function startSignIn(accountId: string): Promise<void> {
  if (waiting.has(accountId)) return;
  waiting.add(accountId);
  await setState(accountId, "signing_in");
  void waitForPerson(accountId)
    .catch(async (error: unknown) => {
      console.error("Sign-in window failed:", error);
      await setState(accountId, "needs_sign_in");
    })
    .finally(() => waiting.delete(accountId));
}
