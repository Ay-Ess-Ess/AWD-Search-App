import "server-only";

/**
 * The stored sign-in for a United account: the email and the (encrypted)
 * password the worker types into United's box. Keyed by the worker's account
 * id (the accounts themselves are not in this database; they live on the search
 * computer). The website's server is the only reader and writer.
 *
 * The password is encrypted with ./secret-box before it is stored and decrypted
 * only when it is handed to the worker to sign in. The email is kept in clear,
 * to show which account a saved sign-in belongs to.
 */
import { z } from "zod";
import { AppError } from "@/core/errors";
import { db } from "./db";
import { open, seal } from "./secret-box";

export interface UnitedCredential {
  email: string;
  password: string;
}

interface Row {
  account_id: string;
  email: string;
  password_cipher: string;
}

const accountIdSchema = z.string().trim().min(1).max(64);
const emailSchema = z.string().trim().min(1).max(200);
const passwordSchema = z.string().min(1).max(500);

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError("invalid_input");
  return result.data;
}

/** Saves (or replaces) the email and password for an account. Encrypts the password first. */
export async function setUnitedCredential(
  accountId: string,
  email: string,
  password: string,
  byUserId: string,
): Promise<void> {
  const id = parse(accountIdSchema, accountId);
  const mail = parse(emailSchema, email);
  const cipher = seal(parse(passwordSchema, password));
  await db()`
    insert into public.united_credentials (account_id, email, password_cipher, updated_by, updated_at)
    values (${id}, ${mail}, ${cipher}, ${byUserId}, now())
    on conflict (account_id) do update set
      email = excluded.email,
      password_cipher = excluded.password_cipher,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at
  `;
}

/** Forgets the saved sign-in for an account. Does nothing when there is none. */
export async function clearUnitedCredential(accountId: string): Promise<void> {
  const id = parse(accountIdSchema, accountId);
  await db()`delete from public.united_credentials where account_id = ${id}`;
}

/**
 * The decrypted email and password for an account, to hand to the worker, or
 * null when there is no saved sign-in. Never throws: a key that is missing or
 * wrong, or a row that cannot be decrypted, is logged and treated as "none", so
 * a sign-in falls back to being done by hand rather than failing outright.
 */
export async function credentialFor(accountId: string): Promise<UnitedCredential | null> {
  const id = accountIdSchema.safeParse(accountId);
  if (!id.success) return null;
  try {
    const [row] = await db()<Row[]>`
      select account_id, email, password_cipher
      from public.united_credentials
      where account_id = ${id.data}
    `;
    if (row === undefined) return null;
    return { email: row.email, password: open(row.password_cipher) };
  } catch (error) {
    console.error(`Could not read the saved United sign-in for ${accountId}:`, error);
    return null;
  }
}

/**
 * The saved email for each account that has one, as a map from account id to
 * email. For showing "auto sign-in on" in the admin panel; no password is
 * decrypted.
 */
export async function credentialEmails(): Promise<Map<string, string>> {
  const rows = await db()<{ account_id: string; email: string }[]>`
    select account_id, email from public.united_credentials
  `;
  return new Map(rows.map((row) => [row.account_id, row.email]));
}
