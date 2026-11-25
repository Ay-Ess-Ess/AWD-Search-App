/**
 * The choices above the live results (sort, stops, enough seats, promo only,
 * cabin, operating airline, total flight time and connection time) and the
 * pure functions that apply them to the priced options.
 */
import { isPromoOption } from "@/core/pricing";
import type { AwardQuote, CashPrice } from "@/core/pricing";
import type { AwardOption, Cabin, LocalDateTime } from "@/core/types";

export const OPTION_SORTS = ["cash", "miles", "departure"] as const;
export type OptionSort = (typeof OPTION_SORTS)[number];

/** A low–high span of minutes (inclusive). */
export interface MinutesRange {
  min: number;
  max: number;
}

export interface OptionFilters {
  sort: OptionSort;
  /** The most stops to allow (0 for nonstop only). Null means any number. */
  maxStops: number | null;
  /** Hide options that show fewer seats left than there are travellers. */
  enoughSeats: boolean;
  /** Show only options that carry a "members pay" promo price. */
  promoOnly: boolean;
  cabin: Cabin | "all";
  /**
   * The operating airlines to keep (an option is kept when any of its airlines
   * is here). Null means every airline — no airline filter.
   */
  airlines: string[] | null;
  /**
   * The whole-journey time to keep, in minutes. Null when no option has a
   * measurable journey time, so the slider is not shown. An option whose time
   * cannot be measured is always kept.
   */
  totalMinutes: MinutesRange | null;
  /**
   * The connection (layover) time to keep, in minutes, applied to every layover
   * of a connecting option. Null when nothing connects. Nonstops are always
   * kept.
   */
  layoverMinutes: MinutesRange | null;
}

/** An option with the cash price our rules give it. */
export interface PricedOption {
  option: AwardOption;
  /** The cash price we would sell at: the cheaper of the standard and promo quotes. */
  price: CashPrice;
  /** The miles `price` is based on. Defaults to the option's standard miles. */
  miles?: number;
  /** True when `price` is the promo (member) quote. */
  isPromo?: boolean;
  /** The pricier alternative quote, to show "with and without promo". Null when there is none. */
  alt?: AwardQuote | null;
}

/** Wall-clock minutes between two local times (one segment, or a layover between two). */
export function minutesBetween(from: LocalDateTime, to: LocalDateTime): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 60_000);
}

/**
 * The layover minutes between each pair of connecting segments, in order.
 * Empty for a nonstop or when the airline gave no segment breakdown.
 */
export function optionLayovers(option: AwardOption): number[] {
  const segments = option.segments ?? [];
  const layovers: number[] = [];
  for (let index = 1; index < segments.length; index += 1) {
    layovers.push(minutesBetween(segments[index - 1].arrivesAt, segments[index].departsAt));
  }
  return layovers;
}

/**
 * The whole journey time in minutes (every flight plus every layover), or null
 * when a segment's flight time is missing — local times across time zones would
 * otherwise add up to the wrong total, so such an option is left unmeasured.
 */
export function optionTotalMinutes(option: AwardOption): number | null {
  const segments = option.segments ?? [];
  if (segments.length === 0 || segments.some((segment) => segment.travelMinutes === null)) {
    return null;
  }
  const flying = segments.reduce((sum, segment) => sum + (segment.travelMinutes ?? 0), 0);
  const waiting = optionLayovers(option).reduce((sum, minutes) => sum + minutes, 0);
  return flying + waiting;
}

/** The low–high span of a set of numbers, or null when there are none. */
function boundsOf(values: readonly number[]): MinutesRange | null {
  if (values.length === 0) return null;
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** The span of journey times across the options, for the total-time slider. */
export function durationBounds(options: readonly AwardOption[]): MinutesRange | null {
  const times = options
    .map((option) => optionTotalMinutes(option))
    .filter((minutes): minutes is number => minutes !== null);
  return boundsOf(times);
}

/** The span of layover times across the options, for the connection-time slider. */
export function layoverBounds(options: readonly AwardOption[]): MinutesRange | null {
  return boundsOf(options.flatMap(optionLayovers));
}

/** The operating airlines across the options, in first-seen order, without repeats. */
export function airlineOptions(options: readonly AwardOption[]): string[] {
  const seen = new Set<string>();
  for (const option of options) {
    for (const airline of option.operatingAirlines) seen.add(airline);
  }
  return [...seen];
}

/** True when at least one option carries a promo price. */
export function anyPromo(options: readonly AwardOption[]): boolean {
  return options.some((option) => isPromoOption(option));
}

/** The most stops any option has, for the stops filter (0 when every option is nonstop). */
export function maxStopsBound(options: readonly AwardOption[]): number {
  return options.reduce((most, option) => Math.max(most, option.stops), 0);
}

/**
 * The filters a fresh answer starts on: the cabin of the form when it has
 * options, every airline, and the time sliders spread to their full span so
 * nothing is hidden until a slider is moved.
 */
export function defaultFilters(options: readonly AwardOption[], cabin: Cabin): OptionFilters {
  const hasCabin = options.some((option) => option.cabin === cabin);
  return {
    sort: "cash",
    maxStops: null,
    enoughSeats: false,
    promoOnly: false,
    cabin: hasCabin ? cabin : "all",
    airlines: null,
    totalMinutes: durationBounds(options),
    layoverMinutes: layoverBounds(options),
  };
}

/** The cash value for all travellers, or null when the option has no cash price. */
export function cashTotal(priced: PricedOption): number | null {
  return priced.price.status === "priced" ? priced.price.total : null;
}

function compareNullable(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function compare(sort: OptionSort, a: PricedOption, b: PricedOption): number {
  const byMiles = a.option.miles - b.option.miles;
  const byDeparture = a.option.departsAt.localeCompare(b.option.departsAt);
  if (sort === "miles") return byMiles || byDeparture;
  if (sort === "departure") return byDeparture || byMiles;
  // Options without a cash price go last, cheapest miles first among them.
  return compareNullable(cashTotal(a), cashTotal(b)) || byMiles || byDeparture;
}

/** A measurable value inside the range; an unmeasured value (null) is always kept. */
function withinRange(value: number | null, range: MinutesRange | null): boolean {
  if (value === null || range === null) return true;
  return value >= range.min && value <= range.max;
}

/** Every layover inside the range; a nonstop (or an option with no breakdown) is kept. */
function layoversWithin(option: AwardOption, range: MinutesRange | null): boolean {
  if (range === null) return true;
  const layovers = optionLayovers(option);
  return layovers.every((minutes) => minutes >= range.min && minutes <= range.max);
}

export function applyFilters(
  options: readonly PricedOption[],
  filters: OptionFilters,
  passengers: number,
): PricedOption[] {
  return options
    .filter(({ option }) => filters.cabin === "all" || option.cabin === filters.cabin)
    .filter(({ option }) => filters.maxStops === null || option.stops <= filters.maxStops)
    .filter(({ option }) => !filters.promoOnly || isPromoOption(option))
    .filter(
      ({ option }) =>
        !filters.enoughSeats || option.seatsLeft === null || option.seatsLeft >= passengers,
    )
    .filter(({ option }) => {
      if (filters.airlines === null) return true;
      const chosen = filters.airlines;
      return option.operatingAirlines.some((airline) => chosen.includes(airline));
    })
    .filter(({ option }) => withinRange(optionTotalMinutes(option), filters.totalMinutes))
    .filter(({ option }) => layoversWithin(option, filters.layoverMinutes))
    .sort((a, b) => compare(filters.sort, a, b));
}

/** The option with the lowest cash value, or null when none has a cash price. */
export function lowestCash(options: readonly PricedOption[]): PricedOption | null {
  let lowest: PricedOption | null = null;
  for (const priced of options) {
    const total = cashTotal(priced);
    if (total === null) continue;
    if (lowest === null || total < (cashTotal(lowest) ?? Infinity)) lowest = priced;
  }
  return lowest;
}

/** How many options each cabin has, for the counts on the cabin chips. */
export function countByCabin(options: readonly PricedOption[]): Map<Cabin, number> {
  const counts = new Map<Cabin, number>();
  for (const { option } of options) counts.set(option.cabin, (counts.get(option.cabin) ?? 0) + 1);
  return counts;
}
