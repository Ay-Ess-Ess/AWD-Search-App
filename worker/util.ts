/**
 * Small, airline-agnostic helpers shared by every connector and by the worker's
 * search and sign-in loops. Nothing here knows about a particular airline.
 */

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const QUOTE_MAX = 200;

/**
 * The airline's own words around the first line that matches `pattern`, so the
 * admin sees what the airline actually said: the matching line, plus the next
 * line when the match is only a short heading ("Something went wrong" / "Sorry,
 * something went wrong. Please try again."). Never more than QUOTE_MAX
 * characters. Falls back to the raw match for a pattern that spans lines (an
 * edge page such as Akamai's "Access Denied … Reference #").
 */
export function quote(text: string, pattern: RegExp): string {
  const lines = text
    .split(/\n+/)
    .map((line) => line.replaceAll(/\s+/g, " ").trim())
    .filter((line) => line !== "");
  const index = lines.findIndex((line) => pattern.test(line));
  let words = "";
  if (index === -1) {
    words = pattern.exec(text)?.[0].replaceAll(/\s+/g, " ").trim() ?? "";
  } else {
    const line = lines[index] ?? "";
    const next = lines[index + 1];
    words = line.length < 40 && next !== undefined ? `${line}. ${next}` : line;
  }
  return words.length > QUOTE_MAX ? `${words.slice(0, QUOTE_MAX - 1)}…` : words;
}
