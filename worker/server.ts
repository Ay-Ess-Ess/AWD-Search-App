/**
 * The worker's small HTTP interface. Only the website talks to it, and
 * every request must carry the shared secret.
 *
 *   GET    /status                       accounts, computer block, idle delay
 *   POST   /settings                     { idleMinutes }  change the window-close delay
 *   POST   /accounts                     { label, airlineCode }  add an account
 *   DELETE /accounts/:id                 remove an account and its browser profile
 *   POST   /accounts/:id/sign-in         open its window to sign in; optional { email, password }
 *   POST   /accounts/:id/close-window    close its window now (it stays signed in)
 *   POST   /accounts/:id/clear-ban       an admin checked a banned account
 *   POST   /accounts/:id/credentials     { email, password }  keep a saved sign-in in memory
 *   DELETE /accounts/:id/credentials     forget the saved sign-in
 *   POST   /accounts/:id/code            { code }  enter the one-time code the airline asked for
 *   POST   /search                       { airlineCode, leg }  search one flight on an airline
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  MAX_ACCOUNT_LABEL_LENGTH,
  MAX_CONCURRENT_SEARCHES,
  MAX_SEARCHES_PER_ACCOUNT,
  MIN_CONCURRENT_SEARCHES,
  MIN_SEARCHES_PER_ACCOUNT,
  type AwardWorkerStatus,
} from "../src/core/award-search";
import { CABINS } from "../src/core/types";
import {
  addAccount,
  clearBan,
  findAccount,
  idleMinutes,
  listAccounts,
  machineBlock,
  maxConcurrentSearches,
  maxSearchesPerAccount,
  removeAccount,
  setIdleMinutes,
  setMaxConcurrentSearches,
  setMaxSearchesPerAccount,
} from "./accounts";
import { WORKER_CONFIG } from "./config";
import { forgetCredentials, rememberCredentials } from "./credentials";
import { isBusy, searchLeg } from "./search";
import { closeWindow } from "./sessions";
import { isSigningIn, startSignIn, submitSignInCode } from "./sign-in";

const MAX_BODY_BYTES = 10_000;
const MAX_PASSENGERS = 9;
/** The window-close delay can be set between one minute and a full day. */
const MIN_IDLE_MINUTES = 1;
const MAX_IDLE_MINUTES = 24 * 60;

/**
 * A fresh id each time the worker starts. It rides on every response header so
 * the website can tell this worker apart from an earlier run: saved sign-ins
 * live only in memory here (see ./credentials), so a new id means the website
 * must hand them over again before auto sign-in can work.
 */
const WORKER_INSTANCE_ID = crypto.randomUUID();

const newAccountSchema = z.object({
  label: z.string().trim().min(1).max(MAX_ACCOUNT_LABEL_LENGTH),
  airlineCode: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_-]+$/),
});
const credentialsSchema = z.object({
  email: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(500),
});
const codeSchema = z.object({ code: z.string().trim().min(1).max(12) });
const settingsSchema = z
  .object({
    idleMinutes: z.number().int().min(MIN_IDLE_MINUTES).max(MAX_IDLE_MINUTES).optional(),
    maxConcurrentSearches: z
      .number()
      .int()
      .min(MIN_CONCURRENT_SEARCHES)
      .max(MAX_CONCURRENT_SEARCHES)
      .optional(),
    maxSearchesPerAccount: z
      .number()
      .int()
      .min(MIN_SEARCHES_PER_ACCOUNT)
      .max(MAX_SEARCHES_PER_ACCOUNT)
      .optional(),
  })
  .refine(
    (value) =>
      value.idleMinutes !== undefined ||
      value.maxConcurrentSearches !== undefined ||
      value.maxSearchesPerAccount !== undefined,
    { message: "Nothing to change." },
  );
/** The optional sign-in the website may send with a sign-in request; an empty body means none. */
const signInSchema = z.preprocess(
  (value) =>
    value !== null && typeof value === "object" && Object.keys(value).length === 0
      ? undefined
      : value,
  credentialsSchema.optional(),
);
const searchSchema = z.object({
  airlineCode: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_-]+$/),
  leg: z.object({
    origin: z.string().regex(/^[A-Z]{3}$/),
    destination: z.string().regex(/^[A-Z]{3}$/),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    cabin: z.enum(CABINS),
    passengers: z.number().int().min(1).max(MAX_PASSENGERS),
  }),
});

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function authorized(request: IncomingMessage): boolean {
  const expected = Buffer.from(`Bearer ${WORKER_CONFIG.secret}`);
  const given = Buffer.from(request.headers.authorization ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "Request too large.");
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw new HttpError(400, "Body is not JSON.");
  }
}

async function readBody<T>(request: IncomingMessage, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, "The request is not valid.");
  return parsed.data;
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "content-type": "application/json",
    "x-worker-instance": WORKER_INSTANCE_ID,
  });
  response.end(JSON.stringify(body));
}

function status(): AwardWorkerStatus {
  return {
    accounts: listAccounts(),
    machineBlock: machineBlock(),
    idleMinutes: idleMinutes(),
    maxConcurrentSearches: maxConcurrentSearches(),
    maxSearchesPerAccount: maxSearchesPerAccount(),
  };
}

function requireIdle(id: string): void {
  if (isBusy(id)) throw new HttpError(409, "The account is searching; try again shortly.");
}

async function accountRoute(
  request: IncomingMessage,
  method: string,
  id: string,
  action: string | undefined,
): Promise<{ status: number; body: unknown }> {
  const account = findAccount(id);
  if (!account) throw new HttpError(404, "No such account.");

  // The website keeps the real sign-in; here we only hold a copy in memory.
  if (action === "credentials") {
    if (method === "POST") {
      rememberCredentials(id, await readBody(request, credentialsSchema));
      return { status: 200, body: status() };
    }
    if (method === "DELETE") {
      forgetCredentials(id);
      return { status: 200, body: status() };
    }
    throw new HttpError(404, "Not found.");
  }

  // The one-time code United asked for, entered in the admin pop-up.
  if (action === "code") {
    if (method !== "POST") throw new HttpError(404, "Not found.");
    const { code } = await readBody(request, codeSchema);
    if (!submitSignInCode(id, code)) {
      throw new HttpError(409, "This account is not waiting for a code.");
    }
    return { status: 200, body: status() };
  }

  if (method === "DELETE" && !action) {
    requireIdle(id);
    if (isSigningIn(id)) throw new HttpError(409, "Someone is signing in to it.");
    await closeWindow(id);
    await removeAccount(id);
    forgetCredentials(id);
    return { status: 200, body: status() };
  }
  if (method !== "POST") throw new HttpError(404, "Not found.");

  switch (action) {
    case "sign-in": {
      if (account.state === "banned") throw new HttpError(409, "Clear the ban first.");
      requireIdle(id);
      await startSignIn(id, await readBody(request, signInSchema));
      return { status: 202, body: status() };
    }
    case "close-window":
      requireIdle(id);
      await closeWindow(id);
      return { status: 200, body: status() };
    case "clear-ban":
      await clearBan(id);
      return { status: 200, body: status() };
    default:
      throw new HttpError(404, "Not found.");
  }
}

async function route(request: IncomingMessage): Promise<{ status: number; body: unknown }> {
  const method = request.method ?? "GET";
  const path = new URL(request.url ?? "/", "http://worker").pathname;
  const [, first, id, action] = path.split("/");

  if (method === "GET" && path === "/status") return { status: 200, body: status() };

  if (method === "POST" && path === "/settings") {
    const changes = await readBody(request, settingsSchema);
    if (changes.idleMinutes !== undefined) await setIdleMinutes(changes.idleMinutes);
    if (changes.maxConcurrentSearches !== undefined) {
      await setMaxConcurrentSearches(changes.maxConcurrentSearches);
    }
    if (changes.maxSearchesPerAccount !== undefined) {
      await setMaxSearchesPerAccount(changes.maxSearchesPerAccount);
    }
    return { status: 200, body: status() };
  }

  if (method === "POST" && path === "/accounts") {
    const { label, airlineCode } = await readBody(request, newAccountSchema);
    // Returns the new account so the website knows its id (to save a sign-in
    // and start signing in right away from the "Add an account" pop-up).
    return { status: 201, body: await addAccount(label, airlineCode) };
  }

  if (first === "accounts" && id) return accountRoute(request, method, id, action);

  if (method === "POST" && path === "/search") {
    const { airlineCode, leg } = await readBody(request, searchSchema);
    return { status: 200, body: await searchLeg(airlineCode, leg) };
  }

  throw new HttpError(404, "Not found.");
}

export function startServer(): void {
  const server = createServer((request, response) => {
    if (!authorized(request)) {
      send(response, 401, { error: "Not authorized." });
      return;
    }
    route(request)
      .then((result) => send(response, result.status, result.body))
      .catch((error: unknown) => {
        if (error instanceof HttpError) {
          send(response, error.status, { error: error.message });
          return;
        }
        console.error(error);
        send(response, 500, { error: "The worker failed." });
      });
  });
  server.listen(WORKER_CONFIG.port, WORKER_CONFIG.host, () => {
    console.log(`Award search worker on http://${WORKER_CONFIG.host}:${WORKER_CONFIG.port}`);
  });
}
