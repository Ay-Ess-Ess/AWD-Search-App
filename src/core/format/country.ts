/** Country names for the two-letter codes in the airport list ("US" → "United States"). */
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

export function formatCountry(code: string): string {
  try {
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    // A code Intl does not know (or an empty one) is shown as it is.
    return code;
  }
}
