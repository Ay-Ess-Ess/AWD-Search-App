/** Formatters for miles, counts and money. */
import type { CurrencyCode } from "../types";
import { LOCALE } from "./locale";

const wholeNumber = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const twoDecimals = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * The currency codes this runtime knows. Intl accepts any three letters and
 * throws on anything else, so we check the list ourselves to get one
 * predictable fallback for every code it does not know.
 */
const KNOWN_CURRENCIES = new Set<string>(Intl.supportedValuesOf("currency"));

/** Building an Intl formatter is slow, so each currency gets one and keeps it. */
const moneyFormats = new Map<CurrencyCode, Intl.NumberFormat>();

function moneyFormatFor(currency: CurrencyCode): Intl.NumberFormat {
  const existing = moneyFormats.get(currency);
  if (existing !== undefined) return existing;

  const created = new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  moneyFormats.set(currency, created);
  return created;
}

/** 80000 becomes "80,000". */
export function formatMiles(miles: number): string {
  return wholeNumber.format(miles);
}

/** A plain count of things (searches, people): 1234 becomes "1,234". */
export function formatCount(count: number): string {
  return wholeNumber.format(count);
}

/**
 * 1445.6 in "USD" becomes "$1,445.60". Always two decimals, so prices line up
 * in a column. An unknown currency code never throws: it is written after the
 * number, e.g. "1,445.60 XYZ".
 */
export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (!KNOWN_CURRENCIES.has(currency)) {
    return `${twoDecimals.format(amount)} ${currency}`;
  }
  return moneyFormatFor(currency).format(amount);
}
