/** Compares dotted version numbers such as "1.10.0", for the extension and the connectors. */

const ONLY_DIGITS = /^\d+$/;

/**
 * "1.10.0" becomes [1, 10, 0]. Anything that is not purely numbers and dots
 * ("", "v2", "1.2-beta") becomes an empty list, which compares as 0.0.0: an
 * unreadable version is treated as the oldest one possible.
 */
function versionParts(version: string): number[] {
  const parts = version.trim().split(".");
  const isNumeric = parts.every((part) => ONLY_DIGITS.test(part));
  return isNumeric ? parts.map(Number) : [];
}

/** -1 when `a` is older than `b`, 1 when it is newer, 0 when they are equal. Missing parts count as 0. */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const partsOfA = versionParts(a);
  const partsOfB = versionParts(b);
  const length = Math.max(partsOfA.length, partsOfB.length);

  // Compare number by number: as text, "1.10" would wrongly sort before "1.9".
  for (let index = 0; index < length; index += 1) {
    const partOfA = partsOfA[index] ?? 0;
    const partOfB = partsOfB[index] ?? 0;
    if (partOfA < partOfB) return -1;
    if (partOfA > partOfB) return 1;
  }
  return 0;
}

/** True when `version` is older than `minimum` and therefore has to be updated. */
export function isVersionBelow(version: string, minimum: string): boolean {
  return compareVersions(version, minimum) === -1;
}
