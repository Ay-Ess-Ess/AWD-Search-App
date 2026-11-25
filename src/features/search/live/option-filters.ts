/**
 * The choices above the live results (sort, nonstop only, enough seats,
 * cabin) and the pure functions that apply them to the priced options.
 */
import type { AwardQuote, CashPrice } from "@/core/pricing";
import type { AwardOption, Cabin } from "@/core/types";

export const OPTION_SORTS = ["cash", "miles", "departure"] as const;
export type OptionSort = (typeof OPTION_SORTS)[number];

export interface OptionFilters {
  sort: OptionSort;
  nonstopOnly: boolean;
  /** Hide options that show fewer seats left than there are travellers. */
  enoughSeats: boolean;
  cabin: Cabin | "all";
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

/** The cabin chosen in the form when it has options, otherwise every cabin. */
export function defaultFilters(options: readonly AwardOption[], cabin: Cabin): OptionFilters {
  const hasCabin = options.some((option) => option.cabin === cabin);
  return { sort: "cash", nonstopOnly: false, enoughSeats: false, cabin: hasCabin ? cabin : "all" };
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

export function applyFilters(
  options: readonly PricedOption[],
  filters: OptionFilters,
  passengers: number,
): PricedOption[] {
  return options
    .filter(({ option }) => filters.cabin === "all" || option.cabin === filters.cabin)
    .filter(({ option }) => !filters.nonstopOnly || option.stops === 0)
    .filter(
      ({ option }) =>
        !filters.enoughSeats || option.seatsLeft === null || option.seatsLeft >= passengers,
    )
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
