/**
 * Every failure a data source can report. Screens translate the code into a
 * message; they never show raw error text to the user.
 */
export const APP_ERROR_CODES = [
  /** Nobody is signed in, or the session expired. */
  "unauthenticated",
  /** Signed in, but the role does not allow this action. */
  "forbidden",
  "invalid_credentials",
  "not_found",
  /** The change clashes with existing data, e.g. a second rule for the same target. */
  "conflict",
  /** The input did not pass validation. */
  "invalid_input",
  "unknown",
] as const;
export type AppErrorCode = (typeof APP_ERROR_CODES)[number];

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message?: string) {
    super(message ?? code);
    this.name = "AppError";
    this.code = code;
  }
}

/** True for one of the codes above, e.g. when it arrives from the server as text. */
export function isAppErrorCode(value: unknown): value is AppErrorCode {
  return typeof value === "string" && (APP_ERROR_CODES as readonly string[]).includes(value);
}

/** The code of any thrown value: an AppError keeps its code, anything else is "unknown". */
export function errorCode(error: unknown): AppErrorCode {
  return error instanceof AppError ? error.code : "unknown";
}
