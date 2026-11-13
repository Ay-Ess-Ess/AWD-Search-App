/**
 * Collects the answers United's results page receives from United's own
 * servers, keeps the ones that hold flights, and (when capture is on) saves
 * every answer to .worker-data/captures for checking the reader against.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page, Response } from "@playwright/test";
import { WORKER_CONFIG } from "../config";

const UNITED_HOST = "www.united.com";
/** Small JSON answers are tracking pings, not data. */
const MIN_DATA_LENGTH = 2_000;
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
  return {
    payloads,
    stop: () => page.off("response", listener),
  };
}
