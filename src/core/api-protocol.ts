/**
 * How the browser and the website's server talk: the addresses and the one
 * header both sides must spell the same way. The requests themselves are
 * described in src/server/rpc/handle.ts (server) and
 * src/data/api/rpc-client.ts (browser).
 */

/** POST {RPC_PATH}/<area>/<method> with { "args": [...] }. */
export const RPC_PATH = "/api/rpc";

/** GET: { "data": Session | null }. */
export const SESSION_PATH = "/api/session";

/** The browser's time zone, e.g. "Europe/London": where "today" starts for the person. */
export const TIME_ZONE_HEADER = "x-time-zone";
