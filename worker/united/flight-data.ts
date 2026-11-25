/**
 * Collects the answers United's results page receives from United's own
 * servers, keeps the ones that hold flights, and (when capture is on) saves
 * every answer to .worker-data/captures for checking the reader against.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page, Request, Response } from "@playwright/test";
import { readUnitedAnswers } from "../../src/core/airlines/united-results";
import { WORKER_CONFIG } from "../config";

const UNITED_HOST = "www.united.com";
/** Small JSON answers are tracking pings, not data. */
const MIN_DATA_LENGTH = 2_000;
/**
 * The shopping calls United's results page makes: it validates the route, then
 * fetches the nonstop list (fast) and the connections list (slower — it shops
 * every partner) together. While one is still in flight, more awards are still
 * on their way, so the search must not return yet. See pendingShopRequests.
 */
const SHOP_ENDPOINT = /\/(FetchFlights|ShopValidate)\b/i;
const FLIGHT_KEYS = new Set(["Flights", "Trips"]);
const MAX_KEY_DEPTH = 5;

function hasFlightKey(value: unknown, depth: number): boolean {
  if (depth > MAX_KEY_DEPTH || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.slice(0, 3).some((item) => hasFlightKey(item, depth + 1));
  return Object.entries(value).some(
    ([key, child]) => FLIGHT_KEYS.has(key) || hasFlightKey(child, depth + 1),
  );
}

/** True when a JSON answer from United looks like it lists flights. */
export function looksLikeFlightData(payload: unknown): boolean {
  return hasFlightKey(payload, 0);
}

/**
 * How many flights United's answers list so far. United first sends a
 * "validate" answer whose flight list is empty (it only confirms the route and
 * filters), then the real flights — and it adds them in batches, a few at a
 * time. So the search waits for this count to be above zero (the day has
 * seats) and then to stop growing (every batch is in), instead of returning on
 * the first answer and keeping only the first few awards.
 */
export function flightCount(payloads: readonly unknown[]): number {
  return readUnitedAnswers(payloads).flightCount;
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
    `${new Date().toISOString().replaceAll(":", "-")}-${label}`,
  );
  let captured = 0;

  // United's shopping calls still waiting for an answer. The search waits for
  // this to reach zero so it reads the connections list too, not just the
  // nonstops that come back first.
  const pending = new Set<Request>();
  function isShopRequest(request: Request): boolean {
    let url: URL;
    try {
      url = new URL(request.url());
    } catch {
      return false;
    }
    return url.hostname === UNITED_HOST && SHOP_ENDPOINT.test(url.pathname);
  }
  const onRequest = (request: Request) => {
    if (isShopRequest(request)) pending.add(request);
  };
  const onRequestSettled = (request: Request) => pending.delete(request);

  async function onResponse(response: Response): Promise<void> {
    const url = new URL(response.url());
    const type = response.headers()["content-type"] ?? "";
    if (url.hostname !== UNITED_HOST || !type.includes("json")) return;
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
    /** How many of United's shopping calls are still waiting for an answer. */
    pendingShopRequests: () => pending.size,
    stop: () => {
      page.off("response", listener);
      page.off("request", onRequest);
      page.off("requestfinished", onRequestSettled);
      page.off("requestfailed", onRequestSettled);
    },
  };
}
