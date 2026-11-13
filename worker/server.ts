/**
 * The worker's small HTTP interface. Only the website talks to it, from the
 * same computer, and every request must carry the shared secret. Passwords
 * come in here and are never sent back out.
 *
 *   GET    /status                    accounts, computer block, daily limit
 *   POST   /accounts                  { label, memberId, password }  add an account
 *   DELETE /accounts/:id              remove an account, its password and its session
 *   POST   /accounts/:id/password     { label, memberId, password }  change them
 *   POST   /accounts/:id/sign-in      sign in now (on a sample flight)
 *   POST   /accounts/:id/code         { code }  the verification code United sent
 *   POST   /accounts/:id/clear-ban    an admin checked a banned account
 *   POST   /search                    { leg }  search one flight
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  MAX_ACCOUNT_LABEL_LENGTH,
  MAX_MEMBER_ID_LENGTH,
  MAX_PASSWORD_LENGTH,
  type AwardWorkerStatus,
} from "../src/core/award-search";
import { CABINS } from "../src/core/types";
import {
  addAccount,
  clearBan,
  findAccount,
  listAccounts,
  machineBlock,
  removeAccount,
  setCredentials,
} from "./accounts";
import { dropCodeRequest, hasCodeRequest } from "./code-requests";
import { WORKER_CONFIG } from "./config";
import { checkAccount, isBusy, searchLeg, submitCode } from "./search";

const MAX_BODY_BYTES = 10_000;
const MAX_PASSENGERS = 9;

const accountSchema = z.object({
  label: z.string().trim().min(1).max(MAX_ACCOUNT_LABEL_LENGTH),
  memberId: z.string().trim().min(3).max(MAX_MEMBER_ID_LENGTH),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});
const codeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{4,12}$/),
});
const legSchema = z.object({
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
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

function status(): AwardWorkerStatus {
  return {
    accounts: listAccounts(),
    machineBlock: machineBlock(),
    dailyLimit: WORKER_CONFIG.dailyLimit,
  };
}

function requireIdle(id: string): void {
  if (isBusy(id)) throw new HttpError(409, "The account is searching; try again shortly.");
}

async function accountRoute(
  method: string,
  id: string,
  action: string | undefined,
  request: IncomingMessage,
): Promise<{ status: number; body: unknown }> {
  const account = findAccount(id);
  if (!account) throw new HttpError(404, "No such account.");

  if (method === "DELETE" && !action) {
    requireIdle(id);
    await dropCodeRequest(id);
    await removeAccount(id);
    return { status: 200, body: status() };
  }
  if (method !== "POST") throw new HttpError(404, "Not found.");

  switch (action) {
    case "password": {
      const input = await readBody(request, accountSchema);
      requireIdle(id);
      await dropCodeRequest(id);
      await setCredentials(id, input.label, { memberId: input.memberId, password: input.password });
      void checkAccount(id);
      return { status: 202, body: status() };
    }
    case "sign-in":
      if (account.state === "banned") throw new HttpError(409, "Clear the ban first.");
      await dropCodeRequest(id);
      void checkAccount(id);
      return { status: 202, body: status() };
    case "code": {
      const { code } = await readBody(request, codeSchema);
      if (!hasCodeRequest(id)) throw new HttpError(409, "United is not waiting for a code.");
      await submitCode(id, code);
      return { status: 200, body: status() };
    }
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

  if (method === "POST" && path === "/accounts") {
    const input = await readBody(request, accountSchema);
    const account = await addAccount(input.label, {
      memberId: input.memberId,
      password: input.password,
    });
    void checkAccount(account.id);
    return { status: 201, body: status() };
  }

  if (first === "accounts" && id) return accountRoute(method, id, action, request);

  if (method === "POST" && path === "/search") {
    const { leg } = await readBody(request, legSchema);
    return { status: 200, body: await searchLeg(leg) };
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
    console.log(`United search worker on http://${WORKER_CONFIG.host}:${WORKER_CONFIG.port}`);
  });
}
