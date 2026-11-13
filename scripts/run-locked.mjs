#!/usr/bin/env node
/**
 * Runs one command at a time across everybody working in this folder.
 *
 * Type checks, lint and test runs are heavy. When several people (or coding
 * agents) start them at once on a small machine, it runs out of memory and
 * everything slows to a crawl. Wrap the heavy command with this script and
 * the runs queue up instead:
 *
 *   node scripts/run-locked.mjs npx tsc --noEmit
 *
 * The lock is a folder in the system temp directory. A lock older than ten
 * minutes is treated as left behind by a crashed run and is taken over.
 */
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const LOCK_DIR = join(tmpdir(), "milepost-heavy-command.lock");
const STALE_AFTER_MS = 10 * 60 * 1000;
const POLL_MS = 1500;

const command = process.argv.slice(2);
if (command.length === 0) {
  console.error("Usage: node scripts/run-locked.mjs <command> [arguments]");
  process.exit(2);
}

function tryToLock() {
  try {
    mkdirSync(LOCK_DIR);
    return true;
  } catch {
    try {
      const ageMs = Date.now() - statSync(LOCK_DIR).mtimeMs;
      if (ageMs > STALE_AFTER_MS) rmSync(LOCK_DIR, { recursive: true, force: true });
    } catch {
      // The lock disappeared between the two calls: just try again.
    }
    return false;
  }
}

function unlock() {
  rmSync(LOCK_DIR, { recursive: true, force: true });
}

async function main() {
  let waited = false;
  while (!tryToLock()) {
    if (!waited) console.error("[run-locked] another heavy command is running, waiting for it...");
    waited = true;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }

  const child = spawn(command[0], command.slice(1), { stdio: "inherit" });
  const finish = (code) => {
    unlock();
    process.exit(code ?? 1);
  };
  child.on("exit", (code) => finish(code));
  child.on("error", (error) => {
    console.error(`[run-locked] could not start "${command[0]}": ${error.message}`);
    finish(1);
  });
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => child.kill(signal));
  }
}

main();
