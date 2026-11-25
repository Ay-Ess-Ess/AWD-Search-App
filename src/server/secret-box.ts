import "server-only";

/**
 * Symmetric encryption for small secrets the server stores and reads back, such
 * as a United account's password (see ./united-credentials.ts). It uses
 * AES-256-GCM, so a changed byte in the stored text is detected rather than
 * decrypted to rubbish.
 *
 * The key is UNITED_CREDENTIALS_KEY in the server's environment, 32 bytes given
 * as base64 (preferred) or 64 hex characters:
 *
 *   openssl rand -base64 32
 *
 * It never reaches the browser and is never written to the database — only the
 * ciphertext is. Lose or change it and everything sealed with it can no longer
 * be opened (the team re-enters the passwords).
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

let cachedKey: Buffer | null = null;

/** The raw key as 32 bytes, read once. Throws when it is missing or the wrong size. */
function key(): Buffer {
  if (cachedKey !== null) return cachedKey;
  const raw = (process.env.UNITED_CREDENTIALS_KEY ?? "").trim();
  if (raw === "") {
    throw new Error("UNITED_CREDENTIALS_KEY is not set (see .env.example).");
  }
  const bytes = /^[0-9a-fA-F]{64}$/.test(raw)
    ? Buffer.from(raw, "hex")
    : Buffer.from(raw, "base64");
  if (bytes.length !== KEY_BYTES) {
    throw new Error(
      `UNITED_CREDENTIALS_KEY must be ${KEY_BYTES} bytes (base64 or hex); got ${bytes.length}. ` +
        "Make one with: openssl rand -base64 32",
    );
  }
  cachedKey = bytes;
  return bytes;
}

/** Encrypts text, returning base64 of iv ∥ tag ∥ ciphertext. */
export function seal(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

/** Decrypts what `seal` produced. Throws when the key is wrong or the text was changed. */
export function open(sealed: string): string {
  const buffer = Buffer.from(sealed, "base64");
  if (buffer.length < IV_BYTES + TAG_BYTES) throw new Error("Sealed value is too short.");
  const iv = buffer.subarray(0, IV_BYTES);
  const tag = buffer.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const encrypted = buffer.subarray(IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv(ALGORITHM, key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
