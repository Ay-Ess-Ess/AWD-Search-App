import type {
  AirportCode,
  AwardOption,
  Cabin,
  CurrencyCode,
  FlightSegment,
  LocalDateTime,
} from "../types";

/**
 * United: how to read its award results. United's results page gets its
 * flights from United's own servers as JSON (the "FetchFlights" answer). This
 * file turns such answers into award options: miles and taxes for one
 * passenger, exactly as United lists them. It is shared by the search worker,
 * `npm run united:read` (which reads an answer saved from a normal browser)
 * and, later, the browser extension.
 *
 * Confirmed by public code that reads this answer: flights sit in
 * `data.Trips[].Flights[]`; each flight has `Origin`, `Destination`,
 * `DepartDateTime`, `DestinationDateTime`, `MarketingCarrier`, `FlightNumber`
 * and `Products[]` (one per fare column), and each product has `Prices[]`
 * with `Amount` and `PricingType`.
 *
 * NOT confirmed yet, so read loosely until the first real award answer:
 *  - which price is the miles price (read: currency "MILES" or type "Award")
 *    and which the taxes (read: a type that mentions tax or fees);
 *  - connecting segments (read: `Connections[]`, after the first segment);
 *  - the cabin (read from `ProductType`, `CabinType` or `Description`), the
 *    saver mark (a `ProductType` starting "MIN-", or the word "saver") and
 *    the seats left (`BookingCount`);
 *  - that amounts are per passenger when more than one passenger is searched.
 *
 * A price that cannot be read completely is left out rather than guessed:
 * a missing tax would show a cash price that is too low. `productCount`
 * against `options.length` shows how much was left out.
 */

export interface UnitedReading {
  /** True when at least one answer holds United's flight list. */
  recognized: boolean;
  /** Flights United listed. */
  flightCount: number;
  /** Fare columns with at least one price (sold-out columns carry none). */
  productCount: number;
  /** One option per flight and fare column whose miles and taxes were read. */
  options: AwardOption[];
  /**
   * The first fare column with a price that could not be read, as United
   * wrote it, for spotting a change in United's format. Null when all were read.
   */
  firstUnread: Record<string, unknown> | null;
}

type Fields = Record<string, unknown>;

const SAVER_LABEL = "Saver Award";
/** United's US site prices taxes in dollars; used only when an answer names no currency. */
const SITE_CURRENCY: CurrencyCode = "USD";

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fieldsList(value: unknown): Fields[] {
  return Array.isArray(value) ? value.filter(isFields) : [];
}

function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function amount(value: unknown): number | null {
  const number = typeof value === "string" ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) ? number : null;
}

/** "2026-12-13 06:00", "2026-12-13T06:00:00" or "12/13/2026 06:00" → "2026-12-13T06:00". */
export function unitedLocalTime(value: unknown): LocalDateTime | null {
  const raw = text(value);
  if (raw === null) return null;
  const iso = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(raw);
  if (iso) return `${iso[1]}T${iso[2]}`;
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ](\d{1,2}):(\d{2})/.exec(raw);
  if (!us) return null;
  const [, month, day, year, hour, minute] = us;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T${hour.padStart(2, "0")}:${minute}`;
}

/** The flight list of one answer, or null when the answer is something else. */
function tripsOf(payload: unknown): Fields[] | null {
  if (!isFields(payload)) return null;
  const data = isFields(payload.data) ? payload.data : payload;
  return Array.isArray(data.Trips) ? fieldsList(data.Trips) : null;
}

/** True when a JSON answer has United's flight list (data.Trips[].Flights[]). */
export function isUnitedFlightAnswer(payload: unknown): boolean {
  return (tripsOf(payload) ?? []).some((trip) => Array.isArray(trip.Flights));
}

/** A segment before its award booking class is known (that comes from the fare). */
type RouteSegment = Omit<FlightSegment, "bookingClass">;

type Route = Pick<
  AwardOption,
  | "origin"
  | "destination"
  | "departsAt"
  | "arrivesAt"
  | "stops"
  | "stopAirports"
  | "flightNumbers"
  | "operatingAirlines"
> & { segments: RouteSegment[] };

/** The aircraft code and description United hangs off a segment, when present. */
function equipmentOf(segment: Fields): { equipment: string | null; equipmentName: string | null } {
  const disc = isFields(segment.EquipmentDisclosures) ? segment.EquipmentDisclosures : {};
  return {
    equipment: text(disc.EquipmentType) ?? text(segment.Equipment),
    equipmentName: text(disc.EquipmentDescription),
  };
}

function readRoute(flight: Fields): Route | null {
  const rawSegments = [flight, ...fieldsList(flight.Connections)];
  const first = rawSegments[0];
  const last = rawSegments[rawSegments.length - 1];
  const origin = text(first.Origin);
  const destination = text(last.Destination);
  const departsAt = unitedLocalTime(first.DepartDateTime);
  const arrivesAt = unitedLocalTime(last.DestinationDateTime ?? last.ArrivalDateTime);
  if (!origin || !destination || !departsAt || !arrivesAt) return null;

  const flightNumbers: string[] = [];
  const operatingAirlines: string[] = [];
  const segments: RouteSegment[] = [];
  for (const segment of rawSegments) {
    const carrier = text(segment.MarketingCarrier) ?? "UA";
    const number = text(segment.FlightNumber);
    if (number) flightNumbers.push(`${carrier} ${number}`);
    const operator =
      text(segment.OperatingCarrierDescription) ??
      text(segment.OperatingCarrierName) ??
      text(segment.OperatingCarrier) ??
      text(segment.MarketingCarrierDescription) ??
      carrier;
    if (!operatingAirlines.includes(operator)) operatingAirlines.push(operator);

    const segOrigin = text(segment.Origin);
    const segDestination = text(segment.Destination);
    const segDeparts = unitedLocalTime(segment.DepartDateTime);
    const segArrives = unitedLocalTime(segment.DestinationDateTime ?? segment.ArrivalDateTime);
    if (segOrigin && segDestination && segDeparts && segArrives) {
      segments.push({
        carrier,
        flightNumber: number ?? "",
        origin: segOrigin,
        destination: segDestination,
        departsAt: segDeparts,
        arrivesAt: segArrives,
        travelMinutes: amount(segment.TravelMinutes),
        ...equipmentOf(segment),
      });
    }
  }
  const stopAirports: AirportCode[] = rawSegments
    .slice(0, -1)
    .map((segment) => text(segment.Destination))
    .filter((code): code is string => code !== null);

  return {
    origin,
    destination,
    departsAt,
    arrivesAt,
    stops: rawSegments.length - 1,
    stopAirports,
    flightNumbers,
    operatingAirlines,
    segments,
  };
}

function cabinOf(product: Fields): Cabin | null {
  const words = [product.ProductType, product.CabinType, product.Description]
    .map(text)
    .filter((word): word is string => word !== null)
    .join(" ")
    .toLowerCase();
  if (words.includes("premium")) return "premium_economy";
  if (words.includes("business") || words.includes("polaris")) return "business";
  if (words.includes("first")) return "first";
  if (words.includes("econ") || words.includes("coach")) return "economy";
  return null;
}

function isSaver(product: Fields): boolean {
  if (/^MIN-/i.test(text(product.ProductType) ?? "")) return true;
  return [product.AwardType, product.Description, product.ProductType].some((value) =>
    /saver/i.test(text(value) ?? ""),
  );
}

function isMilesPrice(price: Fields): boolean {
  const currency = text(price.Currency) ?? "";
  const type = text(price.PricingType) ?? "";
  return /mile/i.test(currency) || (/award/i.test(type) && !/tax|fee/i.test(type));
}

function isTaxPrice(price: Fields): boolean {
  return (
    /tax|fee/i.test(text(price.PricingType) ?? "") && !/mile/i.test(text(price.Currency) ?? "")
  );
}

type Fare = Pick<
  AwardOption,
  | "cabin"
  | "awardLabel"
  | "miles"
  | "taxes"
  | "taxesCurrency"
  | "seatsLeft"
  | "memberMiles"
  | "promoSavingsPercent"
> & { bookingClass: string | null };

/**
 * The lower "members pay" miles United shows for a promo, read from the
 * strike-through pricing United nests under the product. Returned only when it
 * is a real discount (below the standard miles); a member price equal to or
 * above the standard one is no promo and is ignored.
 */
function readPromo(
  product: Fields,
  miles: number,
): Pick<Fare, "memberMiles" | "promoSavingsPercent"> {
  const context = isFields(product.Context) ? product.Context : null;
  const strike = context && isFields(context.StrikeThroughPricing) ? context.StrikeThroughPricing : null;
  const member = amount(strike?.MemberPricing);
  if (member === null || !Number.isInteger(member) || member <= 0 || member >= miles) return {};
  return { memberMiles: member, promoSavingsPercent: Math.round(((miles - member) / miles) * 100) };
}

function readFare(product: Fields): Fare | null {
  const prices = fieldsList(product.Prices);
  const miles = amount(prices.find(isMilesPrice)?.Amount);
  const taxPrice = prices.find(isTaxPrice);
  const taxes = amount(taxPrice?.Amount);
  const cabin = cabinOf(product);
  if (miles === null || !Number.isInteger(miles) || miles <= 0) return null;
  if (taxes === null || taxes < 0 || cabin === null) return null;

  const currency = text(taxPrice?.Currency)?.toUpperCase();
  const seats = amount(product.BookingCount);
  return {
    cabin,
    awardLabel: isSaver(product) ? SAVER_LABEL : null,
    miles,
    taxes,
    taxesCurrency: currency && /^[A-Z]{3}$/.test(currency) ? currency : SITE_CURRENCY,
    seatsLeft: seats !== null && Number.isInteger(seats) && seats > 0 ? seats : null,
    bookingClass: text(product.BookingCode),
    ...readPromo(product, miles),
  };
}

function hasAnyPrice(product: Fields): boolean {
  return fieldsList(product.Prices).some((price) => (amount(price.Amount) ?? 0) > 0);
}

function optionKey(option: AwardOption): string {
  return [
    option.departsAt,
    option.flightNumbers.join("+"),
    option.cabin,
    option.awardLabel,
    option.miles,
  ].join("|");
}

/** Reads every flight answer United sent for one search. Never throws on odd input. */
export function readUnitedAnswers(payloads: readonly unknown[]): UnitedReading {
  const reading: UnitedReading = {
    recognized: false,
    flightCount: 0,
    productCount: 0,
    options: [],
    firstUnread: null,
  };
  const seen = new Set<string>();

  for (const payload of payloads) {
    const trips = tripsOf(payload);
    if (trips === null) continue;
    for (const trip of trips) {
      if (!Array.isArray(trip.Flights)) continue;
      reading.recognized = true;
      for (const flight of fieldsList(trip.Flights)) {
        reading.flightCount += 1;
        const route = readRoute(flight);
        for (const product of fieldsList(flight.Products)) {
          if (!hasAnyPrice(product)) continue;
          reading.productCount += 1;
          const fare = route && readFare(product);
          if (!route || !fare) {
            reading.firstUnread ??= product;
            continue;
          }
          const { segments: routeSegments, ...routeFields } = route;
          const { bookingClass, ...fareFields } = fare;
          const option: AwardOption = {
            ...routeFields,
            ...fareFields,
            segments: routeSegments.map((segment) => ({ ...segment, bookingClass })),
          };
          const key = optionKey(option);
          if (seen.has(key)) continue;
          seen.add(key);
          reading.options.push(option);
        }
      }
    }
  }

  reading.options.sort((a, b) => a.departsAt.localeCompare(b.departsAt) || a.miles - b.miles);
  return reading;
}
