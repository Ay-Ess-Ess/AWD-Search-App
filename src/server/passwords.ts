/**
 * Starting passwords for new and reset team accounts (also used by
 * scripts/create-owner.ts, so it has no Next.js-only imports). The admin hands the
 * password over; the person changes it after signing in. Letters that look
 * alike (l, 1, o, 0, i) are left out so it can be read out or typed safely.
 */
import { randomInt } from "node:crypto";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const GROUPS = 4;
const GROUP_LENGTH = 4;

/** For example "k7pq-3mzx-9hrt-w2fd": about 79 bits of randomness. */
export function newStartingPassword(): string {
  const groups: string[] = [];
  for (let group = 0; group < GROUPS; group += 1) {
    let text = "";
    for (let index = 0; index < GROUP_LENGTH; index += 1) {
      text += ALPHABET[randomInt(ALPHABET.length)];
    }
    groups.push(text);
  }
  return groups.join("-");
}
