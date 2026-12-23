/**
 * Captures Air Canada (Aeroplan) award answers so the reader can be built from a
 * real search. It opens ONE real Chrome window (the worker's anti-detection
 * profile); you sign in to Aeroplan and run one award search by hand, and every
 * JSON answer from aircanada.com is saved under .worker-data/captures/.
 *
 *   npm run aircanada:capture
 *
 * Aeroplan forces a member login and has no public deep link, so this is the
 * only way to see its real answer shape. Only Air Canada's own JSON answers are
 * saved; they can hold flight and account data, so keep the folder private and
 * delete it once the reader is done.
 *
 * Needs desktop Chrome and UNITED_WORKER_SECRET in .env.local (same as the
 * worker). The saved folder is then read to build src/core/airlines/
 * air-canada-results.ts (the reader), exactly how United's reader was finalized.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Response } from "@playwright/test";
import { airCanada } from "../src/core/airlines/air-canada";
import type { LegQuery } from "../src/core/types";
import { firstPage, openAccountWindow } from "../worker/browser";

const AIR_CANADA_HOST = /(^|\.)aircanada\.com$/i;
/** Save even smallish JSON here: the first capture is for finding the shape. */
const MIN_DATA_LENGTH = 500;
const PROFILE_ID = "aircanada-capture";

function sampleLeg(): LegQuery {
  const day = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return {
    origin: "YYZ",
    destination: "LHR",
    date: day.toLocaleDateString("en-CA"),
    cabin: "economy",
    passengers: 1,
  };
}

function captureName(index: number, url: URL): string {
  const path = url.pathname.replaceAll(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  return `${String(index).padStart(2, "0")}-${path.slice(0, 80) || "root"}.json`;
}

async function main(): Promise<void> {
  const dir = join(
    process.cwd(),
    ".worker-data",
    "captures",
    `${new Date().toISOString().replaceAll(":", "-")}-aircanada-capture`,
  );
  const context = await openAccountWindow(PROFILE_ID);
  const page = await firstPage(context);
  let saved = 0;

  page.on("response", (response: Response) => {
    void (async () => {
      let url: URL;
      try {
        url = new URL(response.url());
      } catch {
        return;
      }
      const type = response.headers()["content-type"] ?? "";
      if (!AIR_CANADA_HOST.test(url.hostname) || !type.includes("json")) return;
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

  await page.goto(airCanada.buildSearchUrl(sampleLeg())).catch(() => undefined);

  console.log("\nAir Canada capture window is open.");
  console.log("  1. Sign in to your Aeroplan account in the window.");
  console.log("  2. Run ONE award search (origin, destination, a date with award seats).");
  console.log("  3. Wait for the results to finish loading.");
  console.log(`\nAnswers are being saved to:\n  ${dir}`);
  console.log("\nClose the Chrome window (or press Ctrl-C) when the results are in.\n");

  await new Promise<void>((resolve) => {
    context.on("close", () => resolve());
    process.on("SIGINT", () => resolve());
  });
  await context.close().catch(() => undefined);

  console.log(`\nCaptured ${saved} answer(s) in ${dir}`);
  if (saved > 0) {
    console.log("Next: tell Claude it's done — it reads this folder to build the Air Canada reader.");
  } else {
    console.log("No Air Canada answers were seen. Make sure you ran an award search before closing.");
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
