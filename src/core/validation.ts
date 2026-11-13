/**
 * Checks for everything a person can type into a form.
 *
 * The schemas never contain English. Every error message is a KEY of the
 * validation texts (`common.validation` in the i18n files); the form looks up
 * the sentence for that key. The website uses these schemas today and the API
 * will use the same ones, so both always agree on what is valid.
 */
import { z } from "zod";
import { isValidIsoDate } from "./format";
import { RATE_DECIMALS } from "./pricing";
import { fliesBack, hasValidLegCount } from "./trips";
import {
  CABINS,
  ROUNDING_STEPS,
  TRIP_TYPES,
  type IsoDate,
  type PriceRuleDraft,
  type Role,
  type SearchQuery,
  type Settings,
  type TripLeg,
} from "./types";

/** Written out by hand because `src/core` must not import from the i18n folder. */
export const VALIDATION_MESSAGE_KEYS = [
  "required",
  "email",
  "airport",
  "sameAirport",
  "date",
  "datePast",
  "dateOrder",
  "returnRoute",
  "legs",
  "passengers",
  "password",
  "rate",
  "rateTooHigh",
  "rateDecimals",
  "labels",
  "retentionDays",
  "version",
  "url",
  "tooLong",
  "miles",
  "taxes",
] as const;
export type ValidationMessageKey = (typeof VALIDATION_MESSAGE_KEYS)[number];

const MAX_PASSENGERS = 9;
const MAX_RATE_PER_MILE = 1;
const MAX_LABEL_LENGTH = 60;
const MAX_NAME_LENGTH = 80;

// The limits of the settings are exported: the forms show them to the person
// (the range of days, the character counters).
export const MIN_RETENTION_DAYS = 1;
export const MAX_RETENTION_DAYS = 365;
export const MAX_BANNER_LENGTH = 280;
export const MAX_DISCLAIMER_LENGTH = 500;
export const MAX_OVERLAY_LENGTH = 120;

const AIRPORT_CODE = /^[A-Z]{3}$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;
const VERSION_NUMBER = /^\d+\.\d+\.\d+$/;
const HTTPS_PREFIX = "https://";

// ---------------------------------------------------------------------------
// Small building blocks, shared by several schemas
// ---------------------------------------------------------------------------

const airportSchema = z.string({ error: "airport" }).regex(AIRPORT_CODE, { error: "airport" });

/** Only the two airports of a search: all that the "From and To differ" check needs. */
const routeSchema = z.object({ origin: airportSchema, destination: airportSchema });

const passengersSchema = z
  .number({ error: "passengers" })
  .int({ error: "passengers" })
  .min(1, { error: "passengers" })
  .max(MAX_PASSENGERS, { error: "passengers" });

/** Spaces around an address are a typing slip, not a mistake, so they are cut off first. */
const emailSchema = z
  .string({ error: "email" })
  .trim()
  .pipe(z.email({ error: "email" }));

/** Nobody is invited as an owner: ownership is handed over later, by an owner. */
const INVITABLE_ROLES = ["member", "admin"] as const satisfies readonly Role[];

/** Rates are stored with six decimals; a finer rate would be rounded away without a word. */
function hasFewEnoughDecimals(rate: number): boolean {
  return Number(rate.toFixed(RATE_DECIMALS)) === rate;
}

function isHttpsUrl(value: string): boolean {
  if (!value.startsWith(HTTPS_PREFIX)) return false;
  try {
    // The URL constructor throws when the address cannot be parsed.
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Search form
// ---------------------------------------------------------------------------

/** One flight of the search form. */
function tripLegSchema(today: IsoDate) {
  return z
    .object(
      {
        origin: airportSchema,
        destination: airportSchema,
        date: z
          .string({ error: "date" })
          .refine(isValidIsoDate, { error: "date" })
          // A date that does not exist already has its message above; calling
          // it "in the past" as well would only add a second, confusing one.
          // (zod's `abort` option is not used for this: it would also switch
          // off the "From and To differ" check below.)
          .refine((date) => !isValidIsoDate(date) || date >= today, { error: "datePast" }),
        cabin: z.enum(CABINS, { error: "required" }),
      },
      { error: "required" },
    )
    .refine((leg) => leg.origin !== leg.destination, {
      error: "sameAirport",
      // Shown under "To": that is the field people change to fix it.
      path: ["destination"],
      // zod normally skips a whole-form check as soon as any field is wrong,
      // so this message would only appear after, say, the date was fixed.
      // The check needs nothing but two valid airports, so it runs whenever
      // those are there and the form shows all its mistakes at once.
      when: (payload) => routeSchema.safeParse(payload.value).success,
    }) satisfies z.ZodType<TripLeg>;
}

/** The parts of a trip that the whole-trip checks read: enough to run them safely. */
const tripOutlineSchema = z.object({
  tripType: z.enum(TRIP_TYPES),
  legs: z.array(z.object({ origin: z.string(), destination: z.string(), date: z.string() })),
});

/**
 * The search form. `today` is the viewer's current day ("2026-11-13"); it is a
 * parameter because nothing in `src/core` reads the clock itself.
 *
 * Errors of a flight carry its place in the trip, e.g. "legs.1.date".
 */
export function searchQuerySchema(today: IsoDate) {
  return z
    .object(
      {
        tripType: z.enum(TRIP_TYPES, { error: "required" }),
        legs: z.array(tripLegSchema(today), { error: "required" }),
        passengers: passengersSchema,
      },
      { error: "required" },
    )
    .superRefine(
      (query, context) => {
        if (!hasValidLegCount(query.tripType, query.legs.length)) {
          context.addIssue({ code: "custom", message: "legs", path: ["legs"] });
          return;
        }

        const [outbound, back] = query.legs;
        if (query.tripType === "round_trip" && !fliesBack(outbound, back)) {
          // On the return flight: the form fills its airports from the outbound flight.
          context.addIssue({ code: "custom", message: "returnRoute", path: ["legs", 1, "origin"] });
        }

        query.legs.forEach((leg, index) => {
          const before = query.legs[index - 1];
          // A day that does not exist already has its own message.
          if (before === undefined || !isValidIsoDate(before.date) || !isValidIsoDate(leg.date)) {
            return;
          }
          // Days written as "YYYY-MM-DD" sort correctly as plain text.
          if (leg.date < before.date) {
            context.addIssue({
              code: "custom",
              message: "dateOrder",
              path: ["legs", index, "date"],
            });
          }
        });
      },
      // Runs beside the mistakes inside single flights (as "sameAirport" does above).
      { when: (payload) => tripOutlineSchema.safeParse(payload.value).success },
    ) satisfies z.ZodType<SearchQuery>;
}

// ---------------------------------------------------------------------------
// Pricing rule editor
// ---------------------------------------------------------------------------

/**
 * Both label checks sit on the list as a whole, so their message is reported
 * for "match.labels": the editor shows the labels as one field.
 */
const labelsSchema = z
  .array(z.string({ error: "labels" }), { error: "labels" })
  .refine((labels) => labels.some((label) => label.trim() !== ""), { error: "labels" })
  .refine((labels) => labels.every((label) => label.trim().length <= MAX_LABEL_LENGTH), {
    error: "tooLong",
  });

const ruleMatchSchema = z.discriminatedUnion(
  "type",
  [
    z.object({ type: z.literal("default") }),
    z.object({ type: z.literal("cabin"), cabin: z.enum(CABINS, { error: "required" }) }),
    z.object({ type: z.literal("label"), labels: labelsSchema }),
  ],
  { error: "required" },
);

export const priceRuleDraftSchema = z.object(
  {
    airlineId: z.string({ error: "required" }).min(1, { error: "required" }),
    match: ruleMatchSchema,
    // z.number() already refuses NaN and Infinity; they get the "rate" message.
    ratePerMile: z
      .number({ error: "rate" })
      .min(0, { error: "rate" })
      .max(MAX_RATE_PER_MILE, { error: "rateTooHigh" })
      .refine(hasFewEnoughDecimals, { error: "rateDecimals" }),
    addTaxes: z.boolean({ error: "required" }),
    rounding: z.literal(ROUNDING_STEPS, { error: "required" }),
    currency: z.string({ error: "required" }).regex(CURRENCY_CODE, { error: "required" }),
    effectiveFrom: z.iso.datetime({ error: "date" }).optional(),
  },
  { error: "required" },
) satisfies z.ZodType<PriceRuleDraft>;

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export const settingsSchema = z.object(
  {
    saveOptions: z.boolean({ error: "required" }),
    retentionDays: z
      .number({ error: "retentionDays" })
      .int({ error: "retentionDays" })
      .min(MIN_RETENTION_DAYS, { error: "retentionDays" })
      .max(MAX_RETENTION_DAYS, { error: "retentionDays" }),
    bannerText: z.string({ error: "required" }).max(MAX_BANNER_LENGTH, { error: "tooLong" }),
    disclaimerText: z
      .string({ error: "required" })
      .max(MAX_DISCLAIMER_LENGTH, { error: "tooLong" }),
    minExtensionVersion: z.string({ error: "version" }).regex(VERSION_NUMBER, { error: "version" }),
    // Empty is allowed: it means "no download link yet".
    extensionDownloadUrl: z
      .string({ error: "url" })
      .refine((value) => value === "" || isHttpsUrl(value), { error: "url" }),
    overlayMessage: z.string({ error: "required" }).max(MAX_OVERLAY_LENGTH, { error: "tooLong" }),
  },
  { error: "required" },
) satisfies z.ZodType<Settings>;

/** For saving only the settings that changed: the same checks, every field optional. */
export const settingsPatchSchema = settingsSchema.partial() satisfies z.ZodType<Partial<Settings>>;

// ---------------------------------------------------------------------------
// Team and sign-in
// ---------------------------------------------------------------------------

export const inviteSchema = z.object(
  {
    email: emailSchema,
    // Trimmed first, so a name made of spaces counts as empty.
    name: z
      .string({ error: "required" })
      .trim()
      .min(1, { error: "required" })
      .max(MAX_NAME_LENGTH, { error: "tooLong" }),
    role: z.enum(INVITABLE_ROLES, { error: "required" }),
  },
  { error: "required" },
);

export const signInSchema = z.object(
  {
    email: emailSchema,
    password: z.string({ error: "required" }).min(1, { error: "required" }),
  },
  { error: "required" },
);

/** The shortest and longest password a person can choose (the sign-in service stops at 72). */
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 72;

/** A new password a person chooses for themselves. */
export const newPasswordSchema = z
  .string({ error: "password" })
  .min(MIN_PASSWORD_LENGTH, { error: "password" })
  .max(MAX_PASSWORD_LENGTH, { error: "password" });

// ---------------------------------------------------------------------------
// Price preview in the rule editor
// ---------------------------------------------------------------------------

export const previewInputSchema = z.object(
  {
    miles: z.number({ error: "miles" }).int({ error: "miles" }).min(0, { error: "miles" }),
    taxes: z.number({ error: "taxes" }).min(0, { error: "taxes" }),
    passengers: passengersSchema,
  },
  { error: "required" },
);

// ---------------------------------------------------------------------------
// From a failed check to messages a form can show
// ---------------------------------------------------------------------------

function isValidationMessageKey(message: string): message is ValidationMessageKey {
  return (VALIDATION_MESSAGE_KEYS as readonly string[]).includes(message);
}

/**
 * The first message of each field, keyed by the field's path joined with dots:
 * { "ratePerMile": "rateTooHigh", "match.labels": "labels" }.
 * A problem with the value as a whole (not an object at all) gets the key "".
 */
export function fieldErrors(error: z.ZodError): Record<string, ValidationMessageKey> {
  // A Map, not a plain object, while collecting: a field could be called
  // "constructor" and a plain object would claim to have it already.
  const firstByField = new Map<string, ValidationMessageKey>();

  for (const issue of error.issues) {
    const field = issue.path.map(String).join(".");
    if (firstByField.has(field)) continue;
    // Every schema above sets its own message. Should a built-in zod message
    // slip through anyway, the form still gets a key it can translate.
    firstByField.set(field, isValidationMessageKey(issue.message) ? issue.message : "required");
  }
  return Object.fromEntries(firstByField);
}
