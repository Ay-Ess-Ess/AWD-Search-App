/**
 * Encrypts the United member number and password before they are saved in
 * .worker-data/state.json (AES-256-GCM, with a key derived from
 * UNITED_WORKER_SECRET). If that secret changes, the saved passwords can no
 * longer be read and the accounts ask for their password again.
 */
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { WORKER_CONFIG } from "./config";

export interface Sealed {
  iv: string;
  tag: string;
  data: string;
}

export interface Credentials {
  memberId: string;
  password: string;
}

const ALGORITHM = "aes-256-gcm";
const KEY = scryptSync(WORKER_CONFIG.secret, "milepost-united-worker", 32);
const IV_BYTES = 12;

export function sealCredentials(credentials: Credentials): Sealed {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, KEY, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(credentials), "utf8"), cipher.final()]);
  return {
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: data.toString("base64"),
  };
}

/** The saved credentials, or null when they cannot be read (for example after a new secret). */
export function openCredentials(sealed: Sealed): Credentials | null {
  try {
    const decipher = createDecipheriv(ALGORITHM, KEY, Buffer.from(sealed.iv, "base64"));
    decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));
    const text = Buffer.concat([
      decipher.update(Buffer.from(sealed.data, "base64")),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(text) as Partial<Credentials>;
    if (typeof parsed.memberId !== "string" || typeof parsed.password !== "string") return null;
    return { memberId: parsed.memberId, password: parsed.password };
  } catch {
    return null;
  }
}
