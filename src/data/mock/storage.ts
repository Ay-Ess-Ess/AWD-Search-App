/**
 * Where the demo data is saved. The data source only needs to read, write
 * and clear one piece of text, so tests can swap the browser's localStorage
 * for a simple in-memory version.
 */
export interface MockStorage {
  /** The saved text, or null when nothing was saved yet. */
  read(): string | null;
  write(value: string): void;
  clear(): void;
}

/** The "v1" is part of the key so a future format can live next to the old one. */
export const STORAGE_KEY = "milepost.demo.v1";

/**
 * Saves to the browser's localStorage. The browser is only touched when a
 * method is called, never when this function runs, so creating the storage is
 * safe anywhere. Errors (private browsing, storage full) are handled by the
 * store that calls these methods.
 */
export function createBrowserStorage(key: string = STORAGE_KEY): MockStorage {
  return {
    read: () => window.localStorage.getItem(key),
    write: (value) => window.localStorage.setItem(key, value),
    clear: () => window.localStorage.removeItem(key),
  };
}

/** Keeps the text in a variable. Used by tests, and handy for previews without a browser. */
export function createMemoryStorage(initialValue: string | null = null): MockStorage {
  let saved = initialValue;
  return {
    read: () => saved,
    write: (value) => {
      saved = value;
    },
    clear: () => {
      saved = null;
    },
  };
}
