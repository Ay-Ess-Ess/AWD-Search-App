/**
 * Collects the answers KLM's award search receives from KLM's (and Air France's
 * shared Flying Blue) servers, keeps the ones that hold flights, and (when
 * capture is on) saves every answer to .worker-data/captures for building the
 * reader against.
 *
 * Host and the GraphQL endpoint are confirmed from a real capture (see
 * src/core/airlines/klm-results.ts): KLM's SPA posts to `/gql/v1` and the award
 * itineraries come back in one `availableOffers` answer. `npm run klm:read` on a
 * saved capture re-confirms the reader. Mirrors worker/aircanada/flight-data.ts.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page, Request, Response } from "@playwright/test";
import { isKlmFlightAnswer, readKlmAnswers } from "../../src/core/airlines/klm-results";
import { WORKER_CONFIG } from "../config";

/** KLM and Air France share one Flying Blue booking engine; answers may come from either. */
const KLM_HOST = /(^|\.)(klm\.com|airfranceklm\.com|airfrance\.com)$/i;
/** Small JSON answers are tracking pings, not data. */
const MIN_DATA_LENGTH = 2_000;
/**
 * KLM's SPA talks to one GraphQL endpoint (`/gql/v1`); the award search posts the
 * `availableOffers` query there. We cannot tell the availability call from the
 * page-load ones by URL alone (the operation name is in the POST body), but by
 * the time a search runs the page-load calls have settled, so waiting on any
 * in-flight `/gql/v1` call is a safe way to know the answer has fully arrived.
 */
const SHOP_ENDPOINT = /\/gql\/v\d+\b/i;

/** True when a JSON answer from KLM looks like it lists flights. */
export function looksLikeFlightData(payload: unknown): boolean {
  return isKlmFlightAnswer(payload);
}

/** How many flights KLM's answers list so far (used to tell when the list has settled). */
export function flightCount(payloads: readonly unknown[]): number {
  return readKlmAnswers(payloads).flightCount;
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
    `${new Date().toISOString().replaceAll(":", "-")}-klm-${label}`,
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
    return KLM_HOST.test(url.hostname) && SHOP_ENDPOINT.test(url.pathname);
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
    if (!KLM_HOST.test(url.hostname) || !type.includes("json")) return;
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
    /** How many of KLM's shopping calls are still waiting for an answer. */
    pendingShopRequests: () => pending.size,
    stop: () => {
      page.off("response", listener);
      page.off("request", onRequest);
      page.off("requestfinished", onRequestSettled);
      page.off("requestfailed", onRequestSettled);
    },
  };
}
