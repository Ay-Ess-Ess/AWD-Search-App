import type {
  AirportCode,
  AwardOption,
  Cabin,
  CurrencyCode,
  FlightSegment,
  LocalDateTime,
} from "../types";

/**
 * KLM (Flying Blue): how to read its award results.
 *
 * KLM's award search ("Book with miles") is a single-page app that gets its
 * flights from a GraphQL endpoint (POST `/gql/v1`) as one JSON answer. The award
 * availability sits in `data.availableOffers.offerItineraries[]`; each itinerary
 * is one routing with:
 *  - `activeConnection` / `connections[0]` → `.segments[]` (the flights: origin,
 *    destination, times, marketing + operating carrier, equipment, duration);
 *  - `upsellCabinProducts[]` → one product per cabin, each with `connections[0]`
 *    holding `cabinClass`, a `price` in MILES, a `tax` in cash, seats and promo.
 *
 * Confirmed from a real signed-in capture (a JFK/EWR→CAI award search). KLM and
 * Air France share one Flying Blue booking engine, so the answer can arrive from
 * an airfranceklm.com host too (the worker listens on both).
 *
 * A fare whose miles OR taxes cannot be read is left out rather than guessed: a
 * missing tax would show a cash price that is too low. A cabin that is sold out
 * comes back with no price and is simply skipped (not counted, not "unread").
 * `productCount` against `options.length` shows how much was left out.
 *
 * `flightProducts[]` is deliberately NOT read: it repeats the same prices as
 * `upsellCabinProducts` without a cabin label, so reading it would double-count.
 */

export interface KlmReading {
  /** True when at least one answer holds Flying Blue's flight list. */
  recognized: boolean;
  /** Itineraries Flying Blue listed. */
  flightCount: number;
  /** Cabin products that carried a price (sold-out cabins carry none). */
  productCount: number;
  /** One option per itinerary and cabin whose miles and taxes were read. */
  options: AwardOption[];
  /** The first priced product that could not be read, for spotting a format change. */
  firstUnread: Record<string, unknown> | null;
}

type Fields = Record<string, unknown>;

/**
 * Flying Blue prices taxes in the member's point-of-sale currency; each `tax`
 * names its own currency, so this is only a fallback when one is missing. The US
 * site prices in USD.
 */
export const KLM_SITE_CURRENCY: CurrencyCode = "USD";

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

/** "2027-02-15T11:00:00" or "2027-02-15 11:00" → "2027-02-15T11:00". */
export function klmLocalTime(value: unknown): LocalDateTime | null {
  const raw = text(value);
  if (raw === null) return null;
  const iso = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(raw);
  return iso ? `${iso[1]}T${iso[2]}` : null;
}

/** The itinerary list of one answer, or null when the answer is something else. */
function itinerariesOf(payload: unknown): Fields[] | null {
  if (!isFields(payload)) return null;
  const data = isFields(payload.data) ? payload.data : payload;
  const offers = isFields(data.availableOffers) ? data.availableOffers : null;
  if (!offers || !Array.isArray(offers.offerItineraries)) return null;
  return fieldsList(offers.offerItineraries);
}

/** True when a JSON answer has Flying Blue's award itineraries. */
export function isKlmFlightAnswer(payload: unknown): boolean {
  return itinerariesOf(payload) !== null;
}

/** Drops the carrier's leading zeros for display, e.g. "0020" → "20". */
function flightNumberText(value: unknown): string | null {
  const raw = text(value);
  if (raw === null) return null;
  return raw.replace(/^0+(?=\d)/, "");
}

/** A segment before its award booking class is known (KLM gives none, so it stays null). */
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

/** The marketing flight code ("SV 20") and the operating airline's name, off a segment. */
function carriersOf(segment: Fields): {
  flightCode: string | null;
  operatingName: string | null;
} {
  const marketing = isFields(segment.marketingFlight) ? segment.marketingFlight : {};
  const carrier = isFields(marketing.carrier) ? marketing.carrier : {};
  const marketingCode = text(carrier.code);
  const number = flightNumberText(marketing.number);
  const operating = isFields(marketing.operatingFlight) ? marketing.operatingFlight : {};
  const operatingCarrier = isFields(operating.carrier) ? operating.carrier : {};
  return {
    flightCode: marketingCode && number ? `${marketingCode} ${number}` : null,
    operatingName:
      text(operatingCarrier.name) ??
      text(operatingCarrier.code) ??
      text(carrier.name) ??
      marketingCode,
  };
}

function stationCode(value: unknown): AirportCode | null {
  return isFields(value) ? text(value.code) : null;
}

/** Reads a connection's segments into a route, or null when it is not readable. */
function readRoute(itinerary: Fields): Route | null {
  const connection = isFields(itinerary.activeConnection)
    ? itinerary.activeConnection
    : fieldsList(itinerary.connections)[0];
  if (!connection) return null;
  const rawSegments = fieldsList(connection.segments);
  const first = rawSegments[0];
  const last = rawSegments[rawSegments.length - 1];
  if (!first || !last) return null;

  const origin = stationCode(first.origin);
  const destination = stationCode(last.destination);
  const departsAt = klmLocalTime(first.departureDateTime);
  const arrivesAt = klmLocalTime(last.arrivalDateTime);
  if (!origin || !destination || !departsAt || !arrivesAt) return null;

  const flightNumbers: string[] = [];
  const operatingAirlines: string[] = [];
  const segments: RouteSegment[] = [];
  for (const segment of rawSegments) {
    const { flightCode, operatingName } = carriersOf(segment);
    if (flightCode) flightNumbers.push(flightCode);
    if (operatingName && !operatingAirlines.includes(operatingName)) {
      operatingAirlines.push(operatingName);
    }

    const segOrigin = stationCode(segment.origin);
    const segDestination = stationCode(segment.destination);
    const segDeparts = klmLocalTime(segment.departureDateTime);
    const segArrives = klmLocalTime(segment.arrivalDateTime);
    const marketing = isFields(segment.marketingFlight) ? segment.marketingFlight : {};
    const carrier = isFields(marketing.carrier) ? marketing.carrier : {};
    if (segOrigin && segDestination && segDeparts && segArrives) {
      segments.push({
        carrier: text(carrier.code) ?? "",
        flightNumber: flightNumberText(marketing.number) ?? "",
        origin: segOrigin,
        destination: segDestination,
        departsAt: segDeparts,
        arrivesAt: segArrives,
        equipment: null,
        equipmentName: text(segment.equipmentName),
        travelMinutes: amount(segment.duration),
      });
    }
  }

  const stopAirports = rawSegments
    .slice(0, -1)
    .map((segment) => stationCode(segment.destination))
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
  const words = [product.cabinClass, product.cabinClassTitle]
    .map(text)
    .filter((word): word is string => word !== null)
    .join(" ")
    .toLowerCase();
  if (words.includes("premium")) return "premium_economy";
  if (words.includes("business")) return "business";
  if (words.includes("first")) return "first";
  if (words.includes("econ")) return "economy";
  return null;
}

/**
 * The miles this cabin is OFFERED at, or null when it is not on offer. A sold-out
 * cabin still appears, but with an empty `price` (amount null, no currency) — so
 * "offered" means a positive amount in a MILES price. Returning null here skips
 * the cabin quietly rather than treating it as an unreadable fare.
 */
function offeredMiles(connection: Fields): number | null {
  const price = isFields(connection.price) ? connection.price : null;
  if (!price || !/mile/i.test(text(price.currencyCode) ?? "")) return null;
  const miles = amount(price.amount);
  return miles !== null && miles > 0 ? miles : null;
}

type Fare = Pick<
  AwardOption,
  "cabin" | "awardLabel" | "miles" | "taxes" | "taxesCurrency" | "seatsLeft"
>;

/**
 * Reads one offered cabin product (`upsellCabinProducts[].connections[0]`), given
 * the miles it is offered at, into a fare — or null when the taxes or cabin can't
 * be read (a fare we must leave out rather than show with a too-low cash price).
 */
function readFare(product: Fields, milesTotal: number): Fare | null {
  const tax = isFields(product.tax) ? product.tax : null;
  const passengers = amount(product.passengerCount);
  const per = passengers !== null && passengers >= 1 ? passengers : 1;

  const taxTotal = tax ? amount(tax.amount) : null;
  const cabin = cabinOf(product);
  if (taxTotal === null || taxTotal < 0 || cabin === null) return null;

  // Prices cover `passengerCount` passengers; award options carry one. For the
  // confirmed single-passenger search this is a no-op. (Whether KLM's amount is
  // a per-passenger or a party total for 2+ passengers is still unconfirmed —
  // verify against a multi-passenger capture.)
  const miles = Math.round(milesTotal / per);
  if (!Number.isFinite(miles) || miles <= 0) return null;
  const taxes = Math.round((taxTotal / per) * 100) / 100;

  const currency = text(tax?.currencyCode)?.toUpperCase();
  const seats = amount(product.numberOfSeatsAvailable);
  const promoTitle = product.isPromo === true ? text(product.promoTitle) : null;
  return {
    cabin,
    awardLabel: promoTitle,
    miles,
    taxes,
    taxesCurrency: currency && /^[A-Z]{3}$/.test(currency) ? currency : KLM_SITE_CURRENCY,
    seatsLeft: seats !== null && Number.isInteger(seats) && seats > 0 ? seats : null,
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

/** Reads every award answer Flying Blue sent for one search. Never throws on odd input. */
export function readKlmAnswers(payloads: readonly unknown[]): KlmReading {
  const reading: KlmReading = {
    recognized: false,
    flightCount: 0,
    productCount: 0,
    options: [],
    firstUnread: null,
  };
  const seen = new Set<string>();

  for (const payload of payloads) {
    const itineraries = itinerariesOf(payload);
    if (itineraries === null) continue;
    reading.recognized = true;
    for (const itinerary of itineraries) {
      reading.flightCount += 1;
      const route = readRoute(itinerary);
      for (const product of fieldsList(itinerary.upsellCabinProducts)) {
        const connection = fieldsList(product.connections)[0];
        if (!connection) continue;
        const miles = offeredMiles(connection);
        if (miles === null) continue; // cabin not on offer (e.g. sold out)
        reading.productCount += 1;
        const fare = route && readFare(connection, miles);
        if (!route || !fare) {
          reading.firstUnread ??= connection;
          continue;
        }
        const option: AwardOption = {
          origin: route.origin,
          destination: route.destination,
          departsAt: route.departsAt,
          arrivesAt: route.arrivesAt,
          stops: route.stops,
          stopAirports: route.stopAirports,
          flightNumbers: route.flightNumbers,
          operatingAirlines: route.operatingAirlines,
          ...fare,
          segments: route.segments.map((segment) => ({ ...segment, bookingClass: null })),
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
