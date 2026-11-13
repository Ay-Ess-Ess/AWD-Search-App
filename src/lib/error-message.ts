import { errorCode } from "@/core/errors";
import type { Messages } from "@/i18n";

/** The text to show for a failed request. Raw error text is never shown to the user. */
export function errorMessage(t: Messages, error: unknown): string {
  return t.common.errors[errorCode(error)];
}
