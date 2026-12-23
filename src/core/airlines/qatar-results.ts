import type {
  AirportCode,
  AwardOption,
  Cabin,
  CurrencyCode,
  FlightSegment,
  LocalDateTime,
} from "../types";

/**
 * Qatar Airways (Privilege Club): how to read its award results.
 *
 * The shape is confirmed against a real capture (2026-11-27) of Qatar's
 * `dapi/public/bff/web/flight-search/flight-offers` response:
 *
 *   { flightOffers: [ {
 *       origin: { iataCode }, destination: { iataCode },
 *       duration (seconds), numberOfStops,
 *       segments: [ { flightNumber: "QR5943", vehicle: { code, name },
 *                     departure: { origin: { iataCode }, dateTime },
 *                     arrival:   { destination: { iataCode }, dateTime },
 *                     duration (seconds), operatingAirlineName } ],
 *       fareOffers: [ { price: { base, total, currencyCode },
 *                       totalYqYrTax: { amount, currencyCode },
 *                       cabinType: "ECONOMY"|"BUSINESS"|"FIRST",
 *                       fareFamilyCode, availableSeats } ],
 *     } ],
 *     currencies: [ { code, local } ], ... }
 *
 * Cash and award come from TWO endpoints with the same shape: cash from
 * `…/flight-search/flight-offers`, award from `…/flight-search/award-flight-offers`
 * (the page's "QAR | Avios" toggle switches to it). Both are captured; this reader
 * keeps only the AWARD fares. An award fare's price is `{ base: 80000,
 * currencyCode: "AVIOS" }` — note `base`, not the `total` cash fares use, and the
 * currency is the loyalty one (Avios), NOT a real currency listed in `currencies`.
 * So a fare counts as an award only when its price is in a non-fiat currency (or a
 * miles field is present); a cash fare is skipped, never read as miles.
 *
 * Qatar's award list shows ONLY the Avios amount — the cash taxes/fees come later,
 * once a fare is picked — so an award option's `taxes` is 0 here (unknown at this
 * stage), not dropped. Confirmed against a real signed-in Avios capture 2026-12-01.
 * Mirrors united-results.ts; `productCount` vs `options.length` shows how much dropped.
 */

export interface QatarReading {
  /** True when at least one answer looked like Qatar's flight list. */
  recognized: boolean;
  flightCount: number;
  /** Fares that carried an award (Avios) price. */
  productCount: number;
  options: AwardOption[];
  /** The first fare that could not be read, for spotting a format change. Null when all were read. */
  firstUnread: Record<string, unknown> | null;
}

type Fields = Record<string, unknown>;

/** Qatar prices taxes in many currencies; USD is only the fallback when none is named. */
const SITE_CURRENCY: CurrencyCode = "USD";

/** Currency codes that mean "this price is in Avios", not money. */
const AVIOS_CURRENCY = /^(avios|qmiles|qpoints|miles|points)$/i;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fieldsList(value: unknown): Fields[] {
  return Array.isArray(value) ? value.filter(isFields) : [];
}

/** The first of `keys` that is present on `fields`. */
function pick(fields: Fields, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (key in fields && fields[key] !== null && fields[key] !== undefined) return fields[key];
  }
  return undefined;
}

/** The array under `key`, as a list of objects. */
function listUnder(fields: Fields, key: string): Fields[] {
  return Array.isArray(fields[key]) ? fieldsList(fields[key]) : [];
}

function sub(fields: Fields, key: string): Fields {
  const value = fields[key];
  return isFields(value) ? value : {};
}

function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function amount(value: unknown): number | null {
  const number = typeof value === "string" ? Number(value.replaceAll(",", "")) : value;
  return typeof number === "number" && Number.isFinite(number) ? number : null;
}

/** An airport code from a value that may be a string or a nested { iataCode|code }. */
function airport(value: unknown): AirportCode | null {
  if (isFields(value)) return text(pick(value, ["iataCode", "code", "iata", "station"]));
  return text(value);
}

/** "2026-12-27T01:45:00" → "2026-12-27T01:45". */
export function qatarLocalTime(value: unknown): LocalDateTime | null {
  const raw = text(value);
  if (raw === null) return null;
  const match = /(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(raw);
  return match ? `${match[1]}T${match[2]}` : null;
}

/** The flight offers of one answer. */
function offersOf(payload: unknown): Fields[] {
  if (!isFields(payload)) return [];
  const root = isFields(payload.data) ? payload.data : payload;
  return listUnder(root, "flightOffers");
}

/** True when a JSON answer looks like Qatar's flight-offers list. */
export function isQatarFlightAnswer(payload: unknown): boolean {
  return offersOf(payload).some(
    (offer) => Array.isArray(offer.segments) && Array.isArray(offer.fareOffers),
  );
}

/** The real currency codes this answer named, so Avios can be told from money. */
function fiatCurrencies(payload: unknown): Set<string> {
  const codes = new Set<string>();
  if (!isFields(payload)) return codes;
  const root = isFields(payload.data) ? payload.data : payload;
  for (const currency of listUnder(root, "currencies")) {
    const code = text(pick(currency, ["code"]));
    if (code) codes.add(code.toUpperCase());
  }
  return codes;
}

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

/** Splits "QR5943" into carrier "QR" and number "5943". */
function splitFlightNumber(raw: string | null): { carrier: string; number: string } {
  const match = /^([A-Z][A-Z0-9]|[0-9][A-Z])\s*(\d{1,4})$/.exec(raw ?? "");
  if (match) return { carrier: match[1], number: match[2] };
  return { carrier: "QR", number: (raw ?? "").replace(/\D/g, "") };
}

/** Seconds of flight time → whole minutes. */
function minutesOf(seconds: unknown): number | null {
  const value = amount(seconds);
  return value !== null && value > 0 ? Math.round(value / 60) : null;
}

function readRoute(offer: Fields): Route | null {
  const rawSegments = listUnder(offer, "segments");
  if (rawSegments.length === 0) return null;
  const first = rawSegments[0];
  const last = rawSegments[rawSegments.length - 1];

  const origin = airport(pick(offer, ["origin"])) ?? airport(pick(sub(first, "departure"), ["origin"]));
  const destination =
    airport(pick(offer, ["destination"])) ?? airport(pick(sub(last, "arrival"), ["destination"]));
  const departsAt = qatarLocalTime(pick(sub(first, "departure"), ["dateTime"]));
  const arrivesAt = qatarLocalTime(pick(sub(last, "arrival"), ["dateTime"]));
  if (!origin || !destination || !departsAt || !arrivesAt) return null;

  const flightNumbers: string[] = [];
  const operatingAirlines: string[] = [];
  const segments: RouteSegment[] = [];
  for (const segment of rawSegments) {
    const departure = sub(segment, "departure");
    const arrival = sub(segment, "arrival");
    const vehicle = sub(segment, "vehicle");
    const { carrier, number } = splitFlightNumber(text(pick(segment, ["flightNumber"])));
    if (number) flightNumbers.push(`${carrier} ${number}`);
    const operator = text(pick(segment, ["operatingAirlineName"])) ?? carrier;
    if (!operatingAirlines.includes(operator)) operatingAirlines.push(operator);

    const segOrigin = airport(pick(departure, ["origin"]));
    const segDestination = airport(pick(arrival, ["destination"]));
    const segDeparts = qatarLocalTime(pick(departure, ["dateTime"]));
    const segArrives = qatarLocalTime(pick(arrival, ["dateTime"]));
    if (segOrigin && segDestination && segDeparts && segArrives) {
      segments.push({
        carrier,
        flightNumber: number,
        origin: segOrigin,
        destination: segDestination,
        departsAt: segDeparts,
        arrivesAt: segArrives,
        travelMinutes: minutesOf(pick(segment, ["duration"])),
        equipment: text(pick(vehicle, ["code"])),
        equipmentName: text(pick(vehicle, ["name"])),
      });
    }
  }

  const stopAirports: AirportCode[] = rawSegments
    .slice(0, -1)
    .map((segment) => airport(pick(sub(segment, "arrival"), ["destination"])))
    .filter((code): code is string => code !== null);
  const stops = amount(pick(offer, ["numberOfStops"])) ?? rawSegments.length - 1;

  return {
    origin,
    destination,
    departsAt,
    arrivesAt,
    stops,
    stopAirports,
    flightNumbers,
    operatingAirlines,
    segments,
  };
}

function cabinOf(fare: Fields): Cabin | null {
  const words = [pick(fare, ["cabinType"]), pick(fare, ["fareFamilyCode"])]
    .map(text)
    .filter((word): word is string => word !== null)
    .join(" ")
    .toUpperCase();
  if (words.includes("FIRST")) return "first";
  if (words.includes("BUSINESS") || words.includes("QSUITE")) return "business";
  if (words.includes("PREMIUM")) return "premium_economy";
  if (words.includes("ECON")) return "economy";
  return null;
}

/**
 * The Avios amount for a fare: an explicit miles field if Qatar gives one, else
 * the price total when the price is quoted in Avios (a non-money currency).
 * Returns null for a cash fare, so it is skipped rather than read as miles.
 */
function aviosOf(fare: Fields, fiat: Set<string>): number | null {
  const price = sub(fare, "price");
  const direct =
    amount(pick(fare, ["avios", "aviosAmount", "miles", "qmiles", "points"])) ??
    amount(pick(price, ["avios", "miles", "points"]));
  if (direct !== null) return direct;

  // Award price is `{ base: 80000, currencyCode: "AVIOS" }` — `base`, not `total`
  // (which cash fares use). Read it only when the price is in Avios, so a cash
  // fare's `base` (money) is never taken for miles.
  const value = amount(pick(price, ["base", "total", "amount"]));
  const currency = text(pick(price, ["currencyCode", "currency"]))?.toUpperCase();
  if (value === null || !currency) return null;
  const inAvios = AVIOS_CURRENCY.test(currency) || (fiat.size > 0 && !fiat.has(currency));
  return inAvios ? value : null;
}

type Fare = Pick<
  AwardOption,
  "cabin" | "awardLabel" | "miles" | "taxes" | "taxesCurrency" | "seatsLeft"
> & { bookingClass: string | null };

function readFare(fare: Fields, fiat: Set<string>): Fare | null {
  const miles = aviosOf(fare, fiat);
  if (miles === null || !Number.isInteger(miles) || miles <= 0) return null;

  // Qatar's award LIST shows only the Avios amount; the cash taxes/fees appear
  // later, once a fare is picked, so the award response carries no tax. Default to
  // 0 when absent rather than dropping the option (unlike cash fares, which must
  // have their taxes). `totalYqYrTax` is still read if a response ever includes it.
  const taxBox = sub(fare, "totalYqYrTax");
  const taxes = amount(pick(taxBox, ["amount", "total"])) ?? 0;
  const taxCurrency = text(pick(taxBox, ["currencyCode", "currency"]))?.toUpperCase();
  const cabin = cabinOf(fare);
  if (taxes < 0 || cabin === null) return null;

  const seats = amount(pick(fare, ["availableSeats", "seatsRemaining", "seats"]));
  return {
    cabin,
    awardLabel: null,
    miles,
    taxes,
    taxesCurrency: taxCurrency && /^[A-Z]{3}$/.test(taxCurrency) ? taxCurrency : SITE_CURRENCY,
    seatsLeft: seats !== null && Number.isInteger(seats) && seats > 0 ? seats : null,
    bookingClass: text(pick(fare, ["bookingClass", "rbd", "bookingCode"])),
  };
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

/** Reads every flight answer Qatar sent for one search. Never throws on odd input. */
export function readQatarAnswers(payloads: readonly unknown[]): QatarReading {
  const reading: QatarReading = {
    recognized: false,
    flightCount: 0,
    productCount: 0,
    options: [],
    firstUnread: null,
  };
  const seen = new Set<string>();

  for (const payload of payloads) {
    const offers = offersOf(payload);
    if (offers.length === 0) continue;
    reading.recognized = true;
    const fiat = fiatCurrencies(payload);
    for (const offer of offers) {
      reading.flightCount += 1;
      const route = readRoute(offer);
      for (const fare of listUnder(offer, "fareOffers")) {
        if (aviosOf(fare, fiat) === null) continue;
        reading.productCount += 1;
        const read = route && readFare(fare, fiat);
        if (!route || !read) {
          reading.firstUnread ??= fare;
          continue;
        }
        const { segments: routeSegments, ...routeFields } = route;
        const { bookingClass, ...fareFields } = read;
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

  reading.options.sort((a, b) => a.departsAt.localeCompare(b.departsAt) || a.miles - b.miles);
  return reading;
}
