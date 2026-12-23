/**
 * Captures KLM (Flying Blue) so the worker's search can be built from a real
 * session. It opens ONE real Chrome window (the worker's profile); you sign in to
 * Flying Blue and run one award search by hand. Two kinds of thing are saved under
 * .worker-data/captures/…-klm-capture:
 *
 *  - KLM's JSON answers (klm.com / airfranceklm.com) and the GraphQL request
 *    bodies — to confirm the results reader (src/core/airlines/klm-results.ts);
 *  - `dom-NN-controls.json` + `dom-NN-aria.yaml` snapshots of the page's form
 *    controls — so the worker can target KLM's real "Book a flight" widget (its
 *    From/To/date field selectors are the part still to confirm). These save
 *    AUTOMATICALLY every few seconds (deduped), so you do not have to press
 *    anything — just sign in and search as normal.
 *
 *   npm run klm:capture
 *
 * KLM blocks replaying its award GraphQL call (a per-request proof-of-work token),
 * so the saved requests are diagnostic only. Everything saved can hold flight and
 * account data, so keep the folder private and delete it when done.
 *
 * Needs desktop Chrome and UNITED_WORKER_SECRET in .env.local (same as the worker).
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page, Request, Response } from "@playwright/test";
import { klm } from "../src/core/airlines/klm";
import type { LegQuery } from "../src/core/types";
import { firstPage, openAccountWindow } from "../worker/browser";

/** KLM and Air France share one Flying Blue booking engine; save answers from either. */
const KLM_HOST = /(^|\.)(klm\.com|airfranceklm\.com|airfrance\.com)$/i;
/** KLM's SPA talks to this GraphQL endpoint; recording the POST body pins the query. */
const GRAPHQL_ENDPOINT = /\/gql\/v\d+\b/i;
/** Save even smallish JSON here: the first capture is for finding the shape. */
const MIN_DATA_LENGTH = 500;
/** How often the page's form controls are snapshotted (deduped, so repeats cost nothing). */
const DOM_DUMP_EVERY_MS = 4_000;
const PROFILE_ID = "klm-capture";

function sampleLeg(): LegQuery {
  const day = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return {
    origin: "AMS",
    destination: "JFK",
    date: day.toLocaleDateString("en-CA"),
    cabin: "economy",
    passengers: 1,
  };
}

function captureName(index: number, url: URL): string {
  const path = url.pathname.replaceAll(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  return `${String(index).padStart(2, "0")}-${path.slice(0, 80) || "root"}.json`;
}

/** Header names whose VALUE is the session or a secret: keep the name, hide the value. */
const SECRET_HEADER = /cookie|authorization|^x-.*(token|auth|session)|csrf|xsrf|bearer/i;

/** The request's app headers with session/secret values hidden (names kept). */
function safeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    out[name] = SECRET_HEADER.test(name) ? "<redacted>" : value;
  }
  return out;
}

/**
 * Every interactive control on the page, with just the attributes used to target
 * it (role, name, id, placeholder, aria-label, associated label, test id, button
 * text) and whether it is visible. No values are read, so no flight/account data
 * is saved — this is only the shape of the form, for writing worker selectors.
 */
function readControls(page: Page) {
  // NB: everything inside page.evaluate must be ONE anonymous arrow with no named
  // inner functions — tsx/esbuild's keepNames wraps a named function with a
  // `__name(...)` helper that is undefined in the browser ("__name is not defined").
  return page.evaluate(() => {
    const selector =
      'input,select,textarea,button,[role="combobox"],[role="button"],[role="switch"],' +
      '[role="checkbox"],[role="tab"],[role="radio"],[role="searchbox"],[role="spinbutton"]';
    return Array.from(document.querySelectorAll(selector)).map((el) => {
      const rect = el.getBoundingClientRect();
      const labelledby = el.getAttribute("aria-labelledby");
      const labelledText = labelledby
        ? labelledby
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent?.trim())
            .filter(Boolean)
            .join(" ") || null
        : null;
      const forLabel = el.id
        ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent?.trim() || null
        : null;
      return {
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute("type"),
        role: el.getAttribute("role"),
        name: el.getAttribute("name"),
        id: el.id || null,
        placeholder: el.getAttribute("placeholder"),
        ariaLabel: el.getAttribute("aria-label"),
        labelledBy: labelledText,
        labelFor: forLabel,
        testId:
          el.getAttribute("data-testid") ??
          el.getAttribute("data-test") ??
          el.getAttribute("data-cy"),
        text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50) || null,
        visible: rect.width > 0 && rect.height > 0,
      };
    });
  });
}

async function main(): Promise<void> {
  const dir = join(
    process.cwd(),
    ".worker-data",
    "captures",
    `${new Date().toISOString().replaceAll(":", "-")}-klm-capture`,
  );
  const context = await openAccountWindow(PROFILE_ID);
  const page = await firstPage(context);
  let saved = 0;
  let savedRequests = 0;
  let domDumps = 0;
  const seenControls = new Set<string>();

  /** Saves KLM's GraphQL requests (diagnostic) and JSON answers on one page. */
  function attachCapture(target: Page): void {
    target.on("request", (request: Request) => {
      void (async () => {
        if (request.method() !== "POST") return;
        let url: URL;
        try {
          url = new URL(request.url());
        } catch {
          return;
        }
        if (!KLM_HOST.test(url.hostname) || !GRAPHQL_ENDPOINT.test(url.pathname)) return;
        const body = request.postData();
        if (!body) return;
        savedRequests += 1;
        const record = {
          url: request.url(),
          method: request.method(),
          headers: safeHeaders(request.headers()),
          body,
        };
        await mkdir(dir, { recursive: true });
        await writeFile(
          join(dir, `req-${String(savedRequests).padStart(2, "0")}-gql.json`),
          JSON.stringify(record, null, 2),
          "utf8",
        );
      })();
    });

    target.on("response", (response: Response) => {
      void (async () => {
        let url: URL;
        try {
          url = new URL(response.url());
        } catch {
          return;
        }
        const type = response.headers()["content-type"] ?? "";
        if (!KLM_HOST.test(url.hostname) || !type.includes("json")) return;
        let text: string;
        try {
          text = await response.text();
        } catch {
          return; // The page moved on before the answer could be read.
        }
        if (text.length < MIN_DATA_LENGTH) return;
        saved += 1;
        await mkdir(dir, { recursive: true });
        await writeFile(join(dir, captureName(saved, url)), text, "utf8");
        console.log(`  saved ${captureName(saved, url)}  (${Math.ceil(text.length / 1024)} kB)`);
      })();
    });
  }

  /**
   * Snapshots the form controls of every open page. Deduped on the control list,
   * so each distinct layout (signed-out home, signed-in home, Miles on, results)
   * is saved once and repeats cost nothing. Automatic — no keypress needed.
   */
  async function dumpControls(): Promise<void> {
    for (const target of context.pages()) {
      if (target.isClosed()) continue;
      const controls = await readControls(target).catch(() => null);
      if (!controls || controls.length === 0) continue;
      const signature = JSON.stringify(controls);
      if (seenControls.has(signature)) continue;
      seenControls.add(signature);
      domDumps += 1;
      const tag = String(domDumps).padStart(2, "0");
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `dom-${tag}-controls.json`), signature, "utf8");
      const aria = await target
        .locator("body")
        .ariaSnapshot()
        .catch(() => null);
      if (aria !== null) await writeFile(join(dir, `dom-${tag}-aria.yaml`), aria, "utf8");
      let host = "";
      try {
        host = new URL(target.url()).host;
      } catch {
        /* about:blank etc. */
      }
      console.log(`  saved DOM snapshot #${tag}  (${controls.length} controls on ${host})`);
    }
  }

  attachCapture(page);
  // Results (or the login) may open in a new tab — capture those too.
  context.on("page", (opened) => attachCapture(opened));

  await page.goto(klm.buildSearchUrl(sampleLeg())).catch(() => undefined);

  console.log("\nKLM capture window is open.");
  console.log("  1. Sign in to your Flying Blue account in the window.");
  console.log("  2. Run ONE award search (origin, destination, a date with award seats)");
  console.log("     and wait for the results to finish loading.");
  console.log("\nThe 'Book a flight' widget layout saves automatically — you do not");
  console.log("need to press anything. (Pressing ENTER here forces an extra snapshot.)");
  console.log(`\nEverything is saved to:\n  ${dir}`);
  console.log("\nClose the Chrome window (or press Ctrl-C) when you are done.\n");

  // Snapshot the controls now and on a timer; also on demand if ENTER is pressed.
  await dumpControls();
  const timer = setInterval(() => void dumpControls(), DOM_DUMP_EVERY_MS);
  process.stdin.setEncoding("utf8");
  process.stdin.resume();
  process.stdin.on("data", () => void dumpControls());

  await new Promise<void>((resolve) => {
    context.on("close", () => resolve());
    process.on("SIGINT", () => resolve());
  });
  clearInterval(timer);
  await context.close().catch(() => undefined);

  console.log(
    `\nCaptured ${saved} answer(s), ${savedRequests} GraphQL request(s) and ` +
      `${domDumps} DOM snapshot(s) in ${dir}`,
  );
  if (domDumps > 0) {
    console.log("Next: tell Claude it's done — it reads the dom-*-controls.json to wire the search.");
  } else {
    console.log("No DOM snapshots were saved — did the window open? Try again.");
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
