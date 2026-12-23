/**
 * Collects the answers Qatar's award finder receives from Qatar's own servers,
 * keeps the ones that hold flights, and (when capture is on) saves every answer
 * to .worker-data/captures for checking the reader against.
 *
 * ⚠️ SPECULATIVE host/endpoint/keys — see src/core/airlines/qatar-results.ts.
 * Qatar's real award endpoints are login-gated and undocumented; the patterns
 * below are a best guess. `npm run qatar:read` on a saved capture is how these
 * get corrected. Mirrors worker/united/flight-data.ts.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page, Request, Response } from "@playwright/test";
import { isQatarFlightAnswer } from "../../src/core/airlines/qatar-results";
import { WORKER_CONFIG } from "../config";

const QATAR_HOST = /(^|\.)qatarairways\.com$/i;
/** Small JSON answers are tracking pings, not data. */
const MIN_DATA_LENGTH = 2_000;
/**
 * The shopping calls Qatar's award finder is believed to make while it builds
 * the results (availability, pricing, upsell). The search waits for these to
 * settle so a slow connections/upsell call is not missed. UNCONFIRMED.
 */
const SHOP_ENDPOINT = /\/(availability|shopping|flights?|revenue|aylr|search|pricing|upsell)\b/i;

/** True when a JSON answer from Qatar looks like it lists flights. */
export function looksLikeFlightData(payload: unknown): boolean {
  return isQatarFlightAnswer(payload);
}

function captureName(index: number, url: URL): string {
  const path = url.pathname.replaceAll(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  return `${String(index).padStart(2, "0")}-${path.slice(0, 80) || "root"}.json`;
}

/**
 * Starts listening on the page. `payloads` fills with every flight answer;
 * call `stop()` when done.
 */
export function listenForFlightData(page: Page, label: string) {
  const payloads: unknown[] = [];
  const captureDir = join(
    WORKER_CONFIG.dataDir,
    "captures",
    `${new Date().toISOString().replaceAll(":", "-")}-qatar-${label}`,
  );
  let captured = 0;

  const pending = new Set<Request>();
  function isShopRequest(request: Request): boolean {
    let url: URL;
    try {
      url = new URL(request.url());
    } catch {
      return false;
    }
    return QATAR_HOST.test(url.hostname) && SHOP_ENDPOINT.test(url.pathname);
  }
  const onRequest = (request: Request) => {
    if (isShopRequest(request)) pending.add(request);
  };
  const onRequestSettled = (request: Request) => pending.delete(request);

  async function onResponse(response: Response): Promise<void> {
    let url: URL;
    try {
      url = new URL(response.url());
    } catch {
      return;
    }
    const type = response.headers()["content-type"] ?? "";
    if (!QATAR_HOST.test(url.hostname) || !type.includes("json")) return;
    let text: string;
    try {
      text = await response.text();
    } catch {
      return; // The page navigated away before the answer was read.
    }
    if (text.length < MIN_DATA_LENGTH) return;
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      return;
    }
    if (looksLikeFlightData(payload)) payloads.push(payload);
    if (WORKER_CONFIG.capture) {
      captured += 1;
      await mkdir(captureDir, { recursive: true });
      await writeFile(join(captureDir, captureName(captured, url)), text, "utf8");
    }
  }

  const listener = (response: Response) => void onResponse(response);
  page.on("response", listener);
  page.on("request", onRequest);
  page.on("requestfinished", onRequestSettled);
  page.on("requestfailed", onRequestSettled);
  return {
    payloads,
    /** How many of Qatar's shopping calls are still waiting for an answer. */
    pendingShopRequests: () => pending.size,
    stop: () => {
      page.off("response", listener);
      page.off("request", onRequest);
      page.off("requestfinished", onRequestSettled);
      page.off("requestfailed", onRequestSettled);
    },
  };
}
