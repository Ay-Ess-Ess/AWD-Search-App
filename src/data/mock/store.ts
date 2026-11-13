/**
 * Holds the demo state and runs every request against it. This file is the
 * "server" of the demo: it waits a moment (so loading states are visible),
 * checks who is signed in, lets the request read or change the state, saves
 * the result and hands back copies of the data.
 */
import type { Permission } from "@/core/permissions";
import type { Id, User } from "@/core/types";
import { requirePermission, requireUser } from "./access";
import { applyRetention } from "./retention";
import { buildSeed } from "./seed";
import { SCHEMA_VERSION, type MockState } from "./state";
import type { MockStorage } from "./storage";

export interface MockStoreOptions {
  storage: MockStorage;
  now: () => Date;
  latencyMs: number;
  newId: () => Id;
}

/** What a request that works without a signed-in user receives. */
export interface PublicCall {
  state: MockState;
  /** The time of this request. Read once, so every timestamp it writes is the same. */
  now: Date;
  newId: () => Id;
}

/** What a request made by a signed-in user receives. */
export interface Call extends PublicCall {
  user: User;
}

export interface MockStore {
  /** Reads for the signed-in user, who must hold `permission`. */
  read<T>(permission: Permission, work: (call: Call) => T): Promise<T>;
  /** Changes the state for the signed-in user, who must hold `permission`, then saves it. */
  change<T>(permission: Permission, work: (call: Call) => T): Promise<T>;
  /** Reads without a signed-in user (only the session look-up needs this). */
  readPublic<T>(work: (call: PublicCall) => T): Promise<T>;
  /** Changes the state without a signed-in user (only signing in needs this), then saves it. */
  changePublic<T>(work: (call: PublicCall) => T): Promise<T>;
  /** Deletes the saved copy. The state in memory is saved again after the current change. */
  clearStorage(): void;
}

/**
 * Callers get copies, never the stored objects themselves. Otherwise a screen
 * that edits a returned object would silently edit the "database" too.
 */
function copyOf<T>(value: T): T {
  return structuredClone(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The parsed value, or null when the text is not valid JSON. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const LIST_FIELDS = ["users", "airlines", "rules", "searches", "options", "audit"] as const;

/** A saved session is either null (signed out) or names the signed-in user. */
function isSavedSession(value: unknown): boolean {
  return value === null || (isRecord(value) && typeof value.userId === "string");
}

/**
 * Turns saved text back into a state. Returns null when the text is not ours:
 * broken JSON, another schema version or missing parts.
 */
function parseState(text: string): MockState | null {
  const parsed = parseJson(text);
  if (!isRecord(parsed) || parsed.schemaVersion !== SCHEMA_VERSION) return null;
  if (!isRecord(parsed.settings) || !isRecord(parsed.extension)) return null;
  if (!isSavedSession(parsed.session)) return null;
  if (!LIST_FIELDS.every((field) => Array.isArray(parsed[field]))) return null;
  // The version matches and the outline is right, so this is data we saved ourselves.
  return parsed as unknown as MockState;
}

export function createMockStore(options: MockStoreOptions): MockStore {
  const { storage } = options;

  /** The state in memory. Null until the first request arrives. */
  let memory: MockState | null = null;
  /** The text we last read from or wrote to storage, to notice changes made by another tab. */
  let lastStoredText: string | null = null;

  function readStorage(): string | null {
    try {
      return storage.read();
    } catch {
      // Storage can be blocked (private browsing). The demo then lives in memory only.
      return null;
    }
  }

  function save(state: MockState): void {
    const text = JSON.stringify(state);
    try {
      storage.write(text);
      lastStoredText = text;
    } catch {
      // Storage is blocked or full: keep working with the state in memory.
    }
  }

  function clearStorage(): void {
    try {
      storage.clear();
      lastStoredText = null;
    } catch {
      // Nothing to wipe when storage is blocked.
    }
  }

  /**
   * The state to work with. It is loaded on the first request, and loaded
   * again whenever the saved text changed behind our back: that happens when
   * the app is open in two tabs, and without it the tabs would overwrite each
   * other's changes.
   */
  function currentState(now: Date): MockState {
    const storedText = readStorage();
    const changedElsewhere = storedText !== null && storedText !== lastStoredText;

    if (memory === null || changedElsewhere) {
      const stored = storedText === null ? null : parseState(storedText);
      if (stored !== null) {
        memory = applyRetention(stored, now);
        lastStoredText = storedText;
      }
    }

    if (memory === null) {
      // Nothing usable was saved: start from the demo data.
      memory = buildSeed(now, options.newId);
      save(memory);
    }
    return memory;
  }

  async function wait(): Promise<void> {
    if (options.latencyMs <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, options.latencyMs));
  }

  function signedInCall(state: MockState, now: Date, permission: Permission): Call {
    const user = requireUser(state);
    requirePermission(user, permission);
    return { state, user, now, newId: options.newId };
  }

  /**
   * Changes work on a copy of the state. The copy only becomes the real state
   * when the work finished without an error, so a rejected request can never
   * leave a half-finished change behind.
   */
  function commit(draft: MockState): void {
    memory = draft;
    save(draft);
  }

  return {
    async read(permission, work) {
      await wait();
      const now = options.now();
      return copyOf(work(signedInCall(currentState(now), now, permission)));
    },

    async change(permission, work) {
      await wait();
      const now = options.now();
      const draft = copyOf(currentState(now));
      const result = work(signedInCall(draft, now, permission));
      commit(draft);
      return copyOf(result);
    },

    async readPublic(work) {
      await wait();
      const now = options.now();
      return copyOf(work({ state: currentState(now), now, newId: options.newId }));
    },

    async changePublic(work) {
      await wait();
      const now = options.now();
      const draft = copyOf(currentState(now));
      const result = work({ state: draft, now, newId: options.newId });
      commit(draft);
      return copyOf(result);
    },

    clearStorage,
  };
}
