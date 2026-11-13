/** Tests for the form checks. Every expected value is a key of the validation texts. */
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import type { SearchQuery, TripLeg } from "./types";
import {
  VALIDATION_MESSAGE_KEYS,
  fieldErrors,
  inviteSchema,
  previewInputSchema,
  priceRuleDraftSchema,
  searchQuerySchema,
  settingsPatchSchema,
  settingsSchema,
  signInSchema,
  type ValidationMessageKey,
} from "./validation";

const TODAY = "2026-11-13";

/** Runs a schema and returns the message key of each field that failed. */
function errorsOf(schema: z.ZodType, value: unknown): Record<string, ValidationMessageKey> {
  const result = schema.safeParse(value);
  return result.success ? {} : fieldErrors(result.error);
}

const validLeg = {
  origin: "EWR",
  destination: "LHR",
  date: "2026-12-01",
  cabin: "business",
} satisfies TripLeg;

const validQuery = {
  tripType: "one_way",
  legs: [validLeg],
  passengers: 1,
} satisfies SearchQuery;

/** The one-way search above, with some fields of its only flight changed. */
function oneWayWith(changes: Record<string, unknown>) {
  return { ...validQuery, legs: [{ ...validLeg, ...changes }] };
}

const validReturnLeg = {
  origin: "LHR",
  destination: "EWR",
  date: "2026-12-08",
  cabin: "business",
} satisfies TripLeg;

const validRoundTrip = {
  tripType: "round_trip",
  legs: [validLeg, validReturnLeg],
  passengers: 2,
} satisfies SearchQuery;

/** The round trip above, with some fields of its return flight changed. */
function roundTripWithReturn(changes: Record<string, unknown>) {
  return { ...validRoundTrip, legs: [validLeg, { ...validReturnLeg, ...changes }] };
}

const validMultiCity = {
  tripType: "multi_city",
  legs: [
    { origin: "SFO", destination: "NRT", date: "2026-12-01", cabin: "business" },
    { origin: "NRT", destination: "SIN", date: "2026-12-05", cabin: "economy" },
    { origin: "SIN", destination: "SFO", date: "2026-12-10", cabin: "first" },
  ],
  passengers: 1,
} satisfies SearchQuery;

/**
 * `count` valid flights, one a day from December 1st, each leaving from the
 * airport the one before landed at.
 */
function chainOfLegs(count: number): TripLeg[] {
  const airports = ["SFO", "NRT", "SIN", "SYD", "AKL", "HNL", "LAX"];
  return Array.from({ length: count }, (_, index) => ({
    origin: airports[index],
    destination: airports[index + 1],
    date: `2026-12-0${index + 1}`,
    cabin: "business",
  }));
}

const validDraft = {
  airlineId: "airline-united",
  match: { type: "default" },
  ratePerMile: 0.018,
  addTaxes: true,
  rounding: 0.01,
  currency: "USD",
};

const validSettings = {
  saveOptions: true,
  retentionDays: 30,
  bannerText: "",
  disclaimerText: "Not affiliated with any airline.",
  minExtensionVersion: "1.2.3",
  extensionDownloadUrl: "https://milepost.test/extension.zip",
  overlayMessage: "Saved to the board.",
};

describe("ValidationMessageKey", () => {
  it("lists every key once", () => {
    expect(new Set(VALIDATION_MESSAGE_KEYS).size).toBe(VALIDATION_MESSAGE_KEYS.length);
    expect(VALIDATION_MESSAGE_KEYS).toHaveLength(21);
  });
});

describe("searchQuerySchema: one flight", () => {
  const schema = searchQuerySchema(TODAY);

  it("accepts a valid search of each trip type and returns it unchanged", () => {
    expect(schema.parse(validQuery)).toEqual(validQuery);
    expect(schema.parse(validRoundTrip)).toEqual(validRoundTrip);
    expect(schema.parse(validMultiCity)).toEqual(validMultiCity);
  });

  it("accepts today and up to nine passengers", () => {
    expect(errorsOf(schema, { ...oneWayWith({ date: TODAY }), passengers: 9 })).toEqual({});
  });

  it("reports airport for codes that are not three upper-case letters", () => {
    for (const origin of ["", "EW", "EWRX", "ewr", "E1R", 5, undefined]) {
      expect(errorsOf(schema, oneWayWith({ origin }))).toEqual({ "legs.0.origin": "airport" });
    }
    expect(errorsOf(schema, oneWayWith({ destination: "london" }))).toEqual({
      "legs.0.destination": "airport",
    });
  });

  it("reports sameAirport on the destination", () => {
    expect(errorsOf(schema, oneWayWith({ destination: "EWR" }))).toEqual({
      "legs.0.destination": "sameAirport",
    });
  });

  it("reports sameAirport together with the mistakes in other fields", () => {
    // Otherwise the message would only show up after the date was corrected.
    expect(errorsOf(schema, oneWayWith({ destination: "EWR", date: "2026-02-30" }))).toEqual({
      "legs.0.destination": "sameAirport",
      "legs.0.date": "date",
    });
    expect(
      errorsOf(schema, { tripType: "one_way", legs: [{ origin: "EWR", destination: "EWR" }] }),
    ).toEqual({
      "legs.0.destination": "sameAirport",
      "legs.0.date": "date",
      "legs.0.cabin": "required",
      passengers: "passengers",
    });
  });

  it("reports airport rather than sameAirport when both fields are empty", () => {
    expect(errorsOf(schema, oneWayWith({ origin: "", destination: "" }))).toEqual({
      "legs.0.origin": "airport",
      "legs.0.destination": "airport",
    });
  });

  it("reports date for something that is not a real day", () => {
    for (const date of [
      "",
      "2026-02-30",
      "2026-13-01",
      "12/01/2026",
      "2026-12-01T18:05",
      20261201,
    ]) {
      expect(errorsOf(schema, oneWayWith({ date }))).toEqual({ "legs.0.date": "date" });
    }
  });

  it("gives a date that does not exist one message, not a second one about the past", () => {
    const result = schema.safeParse(oneWayWith({ date: "2020-02-30" }));
    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.error.issues.map((issue) => issue.message)).toEqual(["date"]);
  });

  it("reports datePast for a day before today", () => {
    expect(errorsOf(schema, oneWayWith({ date: "2026-11-12" }))).toEqual({
      "legs.0.date": "datePast",
    });
    expect(errorsOf(schema, oneWayWith({ date: "2025-12-31" }))).toEqual({
      "legs.0.date": "datePast",
    });
  });

  it("reports passengers outside 1 to 9 or not whole", () => {
    for (const passengers of [0, 10, 1.5, -1, "2", Number.NaN, undefined]) {
      expect(errorsOf(schema, { ...validQuery, passengers })).toEqual({ passengers: "passengers" });
    }
  });

  it("reports required for an unknown cabin", () => {
    expect(errorsOf(schema, oneWayWith({ cabin: "cockpit" }))).toEqual({
      "legs.0.cabin": "required",
    });
  });

  it("reports every field of an empty flight at once", () => {
    expect(errorsOf(schema, { tripType: "one_way", legs: [{}] })).toEqual({
      "legs.0.origin": "airport",
      "legs.0.destination": "airport",
      "legs.0.date": "date",
      "legs.0.cabin": "required",
      passengers: "passengers",
    });
  });

  it("reports every field of an empty form at once", () => {
    expect(errorsOf(schema, {})).toEqual({
      tripType: "required",
      legs: "required",
      passengers: "passengers",
    });
  });

  it("reports required for an unknown trip type or flights that are not a list of objects", () => {
    expect(errorsOf(schema, { ...validQuery, tripType: "open_jaw" })).toEqual({
      tripType: "required",
    });
    expect(errorsOf(schema, { ...validQuery, legs: "EWR-LHR" })).toEqual({ legs: "required" });
    expect(errorsOf(schema, { ...validQuery, legs: ["EWR-LHR"] })).toEqual({
      "legs.0": "required",
    });
  });

  it("reports required for a value that is not an object", () => {
    for (const value of [null, undefined, "EWR-LHR", 5]) {
      expect(errorsOf(schema, value)).toEqual({ "": "required" });
    }
  });
});

describe("searchQuerySchema: whole trip", () => {
  const schema = searchQuerySchema(TODAY);

  it("takes exactly one flight for a one-way trip", () => {
    expect(errorsOf(schema, validQuery)).toEqual({});
    expect(errorsOf(schema, { ...validQuery, legs: [] })).toEqual({ legs: "legs" });
    expect(errorsOf(schema, { ...validQuery, legs: validRoundTrip.legs })).toEqual({
      legs: "legs",
    });
  });

  it("takes exactly two flights for a round trip", () => {
    expect(errorsOf(schema, validRoundTrip)).toEqual({});
    expect(errorsOf(schema, { ...validRoundTrip, legs: [] })).toEqual({ legs: "legs" });
    expect(errorsOf(schema, { ...validRoundTrip, legs: [validLeg] })).toEqual({ legs: "legs" });
    const thirdFlight = { ...validLeg, date: "2026-12-09" };
    expect(
      errorsOf(schema, { ...validRoundTrip, legs: [validLeg, validReturnLeg, thirdFlight] }),
    ).toEqual({ legs: "legs" });
  });

  it("takes two to five flights for a multi-city trip and refuses a sixth", () => {
    for (const count of [2, 3, 4, 5]) {
      expect(errorsOf(schema, { ...validMultiCity, legs: chainOfLegs(count) })).toEqual({});
    }
    for (const count of [0, 1, 6]) {
      expect(errorsOf(schema, { ...validMultiCity, legs: chainOfLegs(count) })).toEqual({
        legs: "legs",
      });
    }
  });

  it("reports a wrong number of flights together with the mistakes inside them", () => {
    const legs = chainOfLegs(6).map((leg, index) =>
      index === 5 ? { ...leg, origin: "hnl" } : leg,
    );
    expect(errorsOf(schema, { ...validMultiCity, legs })).toEqual({
      legs: "legs",
      "legs.5.origin": "airport",
    });
  });

  it("reports returnRoute on the return flight when a round trip does not fly back", () => {
    // Back to another airport, from another airport, and the same way again.
    for (const changes of [
      { destination: "JFK" },
      { origin: "CDG" },
      { origin: "EWR", destination: "LHR" },
    ]) {
      expect(errorsOf(schema, roundTripWithReturn(changes))).toEqual({
        "legs.1.origin": "returnRoute",
      });
    }
  });

  it("does not ask the flights of a multi-city trip to fly back", () => {
    const legs = [validLeg, { ...validReturnLeg, origin: "CDG", destination: "JFK" }];
    expect(errorsOf(schema, { ...validMultiCity, legs })).toEqual({});
  });

  it("reports returnRoute together with the mistakes inside the flights", () => {
    const query = {
      ...validRoundTrip,
      legs: [
        { ...validLeg, date: "2026-02-30" },
        { ...validReturnLeg, destination: "JFK" },
      ],
    };
    expect(errorsOf(schema, query)).toEqual({
      "legs.0.date": "date",
      "legs.1.origin": "returnRoute",
    });
  });

  it("accepts flights on the same day", () => {
    expect(errorsOf(schema, roundTripWithReturn({ date: validLeg.date }))).toEqual({});
    const sameDay = validMultiCity.legs.map((leg) => ({ ...leg, date: "2026-12-01" }));
    expect(errorsOf(schema, { ...validMultiCity, legs: sameDay })).toEqual({});
  });

  it("reports dateOrder on the later flight when it is dated before the one before it", () => {
    expect(errorsOf(schema, roundTripWithReturn({ date: "2026-11-30" }))).toEqual({
      "legs.1.date": "dateOrder",
    });

    const [first, second, third] = validMultiCity.legs;
    const legs = [first, { ...second, date: "2026-12-10" }, { ...third, date: "2026-12-05" }];
    expect(errorsOf(schema, { ...validMultiCity, legs })).toEqual({ "legs.2.date": "dateOrder" });
  });

  it("does not report dateOrder when one of the two dates is not a real day", () => {
    // As plain text both pairs are out of order, so a check without the guard would fire.
    const outboundNotReal = {
      ...validRoundTrip,
      legs: [{ ...validLeg, date: "2026-12-32" }, validReturnLeg],
    };
    expect(errorsOf(schema, outboundNotReal)).toEqual({ "legs.0.date": "date" });
    expect(errorsOf(schema, roundTripWithReturn({ date: "2026-12-00" }))).toEqual({
      "legs.1.date": "date",
    });
  });

  it("reports datePast rather than dateOrder for a later flight in the past", () => {
    expect(errorsOf(schema, roundTripWithReturn({ date: "2026-11-01" }))).toEqual({
      "legs.1.date": "datePast",
    });
  });

  it("reports the mistakes of different flights all at once", () => {
    const [first, second, third] = validMultiCity.legs;
    const query = {
      ...validMultiCity,
      legs: [
        { ...first, origin: "sfo" },
        { ...second, destination: second.origin },
        { ...third, date: "2026-12-04" },
      ],
      passengers: 0,
    };
    expect(errorsOf(schema, query)).toEqual({
      "legs.0.origin": "airport",
      "legs.1.destination": "sameAirport",
      "legs.2.date": "dateOrder",
      passengers: "passengers",
    });
  });
});

describe("priceRuleDraftSchema", () => {
  it("accepts a default, a cabin and a label rule", () => {
    expect(errorsOf(priceRuleDraftSchema, validDraft)).toEqual({});
    expect(
      errorsOf(priceRuleDraftSchema, { ...validDraft, match: { type: "cabin", cabin: "first" } }),
    ).toEqual({});
    expect(
      errorsOf(priceRuleDraftSchema, {
        ...validDraft,
        match: { type: "label", labels: ["Saver"] },
      }),
    ).toEqual({});
  });

  it("accepts the edges of the rate and a start date", () => {
    const edges = { ...validDraft, effectiveFrom: "2026-12-01T00:00:00.000Z" };
    expect(errorsOf(priceRuleDraftSchema, { ...edges, ratePerMile: 0 })).toEqual({});
    expect(errorsOf(priceRuleDraftSchema, { ...edges, ratePerMile: 1 })).toEqual({});
    expect(errorsOf(priceRuleDraftSchema, { ...edges, ratePerMile: 0.000001 })).toEqual({});
  });

  it("reports required for an empty airline", () => {
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, airlineId: "" })).toEqual({
      airlineId: "required",
    });
  });

  it("reports rate for a negative rate or something that is not a finite number", () => {
    for (const ratePerMile of [-0.01, Number.NaN, Number.POSITIVE_INFINITY, "0.018", undefined]) {
      expect(errorsOf(priceRuleDraftSchema, { ...validDraft, ratePerMile })).toEqual({
        ratePerMile: "rate",
      });
    }
  });

  it("reports rateTooHigh above 1", () => {
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, ratePerMile: 1.01 })).toEqual({
      ratePerMile: "rateTooHigh",
    });
  });

  it("reports rateDecimals for more than six decimals", () => {
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, ratePerMile: 0.0180001 })).toEqual({
      ratePerMile: "rateDecimals",
    });
  });

  it("reports labels when a label rule has no real label", () => {
    for (const labels of [[], ["", "   "]]) {
      const draft = { ...validDraft, match: { type: "label", labels } };
      expect(errorsOf(priceRuleDraftSchema, draft)).toEqual({ "match.labels": "labels" });
    }
  });

  it("reports labels when the list of labels is missing", () => {
    const draft = { ...validDraft, match: { type: "label" } };
    expect(errorsOf(priceRuleDraftSchema, draft)).toEqual({ "match.labels": "labels" });
  });

  it("reports tooLong for a label of more than 60 characters", () => {
    const sixty = "x".repeat(60);
    const ok = { ...validDraft, match: { type: "label", labels: [sixty] } };
    const tooLong = { ...validDraft, match: { type: "label", labels: ["Saver", `${sixty}x`] } };

    expect(errorsOf(priceRuleDraftSchema, ok)).toEqual({});
    expect(errorsOf(priceRuleDraftSchema, tooLong)).toEqual({ "match.labels": "tooLong" });
  });

  it("reports required for an unknown kind of match or cabin", () => {
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, match: { type: "route" } })).toEqual({
      "match.type": "required",
    });
    expect(
      errorsOf(priceRuleDraftSchema, { ...validDraft, match: { type: "cabin", cabin: "cockpit" } }),
    ).toEqual({ "match.cabin": "required" });
  });

  it("reports required for a rounding step, currency or switch that is not allowed", () => {
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, rounding: 2 })).toEqual({
      rounding: "required",
    });
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, currency: "usd" })).toEqual({
      currency: "required",
    });
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, addTaxes: "yes" })).toEqual({
      addTaxes: "required",
    });
  });

  it("accepts every rounding step", () => {
    for (const rounding of [0.01, 1, 5, 10]) {
      expect(errorsOf(priceRuleDraftSchema, { ...validDraft, rounding })).toEqual({});
    }
  });

  it("reports date for a start that is not an ISO date-time", () => {
    expect(errorsOf(priceRuleDraftSchema, { ...validDraft, effectiveFrom: "tomorrow" })).toEqual({
      effectiveFrom: "date",
    });
  });
});

describe("settingsSchema", () => {
  it("accepts valid settings", () => {
    expect(settingsSchema.parse(validSettings)).toEqual(validSettings);
  });

  it("accepts an empty download address and the longest texts", () => {
    const edges = {
      ...validSettings,
      retentionDays: 365,
      extensionDownloadUrl: "",
      bannerText: "x".repeat(280),
      disclaimerText: "x".repeat(500),
      overlayMessage: "x".repeat(120),
    };
    expect(errorsOf(settingsSchema, edges)).toEqual({});
    expect(errorsOf(settingsSchema, { ...validSettings, retentionDays: 1 })).toEqual({});
  });

  it("reports retentionDays outside 1 to 365 or not whole", () => {
    for (const retentionDays of [0, 366, 2.5, "30"]) {
      expect(errorsOf(settingsSchema, { ...validSettings, retentionDays })).toEqual({
        retentionDays: "retentionDays",
      });
    }
  });

  it("reports version for anything that does not look like 1.2.3", () => {
    for (const minExtensionVersion of ["", "1.2", "v1.2.3", "1.2.3-beta", "1.2.3.4"]) {
      expect(errorsOf(settingsSchema, { ...validSettings, minExtensionVersion })).toEqual({
        minExtensionVersion: "version",
      });
    }
  });

  it("reports url for an address that is not https", () => {
    for (const extensionDownloadUrl of [
      "http://milepost.test/x",
      "milepost.test",
      "https://",
      "ftp://milepost.test",
    ]) {
      expect(errorsOf(settingsSchema, { ...validSettings, extensionDownloadUrl })).toEqual({
        extensionDownloadUrl: "url",
      });
    }
  });

  it("reports tooLong for texts over their limit", () => {
    expect(errorsOf(settingsSchema, { ...validSettings, bannerText: "x".repeat(281) })).toEqual({
      bannerText: "tooLong",
    });
    expect(errorsOf(settingsSchema, { ...validSettings, disclaimerText: "x".repeat(501) })).toEqual(
      {
        disclaimerText: "tooLong",
      },
    );
    expect(errorsOf(settingsSchema, { ...validSettings, overlayMessage: "x".repeat(121) })).toEqual(
      {
        overlayMessage: "tooLong",
      },
    );
  });

  it("reports required when the save switch is not a boolean", () => {
    expect(errorsOf(settingsSchema, { ...validSettings, saveOptions: "on" })).toEqual({
      saveOptions: "required",
    });
  });
});

describe("settingsPatchSchema", () => {
  it("accepts nothing at all and single fields", () => {
    expect(settingsPatchSchema.parse({})).toEqual({});
    expect(settingsPatchSchema.parse({ retentionDays: 14 })).toEqual({ retentionDays: 14 });
  });

  it("still checks the fields that are given", () => {
    expect(errorsOf(settingsPatchSchema, { retentionDays: 0, minExtensionVersion: "2" })).toEqual({
      retentionDays: "retentionDays",
      minExtensionVersion: "version",
    });
  });
});

describe("inviteSchema", () => {
  const validInvite = { email: "sam@milepost.test", name: "Sam Rivera", role: "member" };

  it("accepts a valid invitation and trims the name", () => {
    expect(inviteSchema.parse({ ...validInvite, name: "  Sam Rivera " })).toEqual(validInvite);
  });

  it("reports email for an address that is not valid", () => {
    for (const email of ["", "sam", "sam@", "@milepost.test", 5]) {
      expect(errorsOf(inviteSchema, { ...validInvite, email })).toEqual({ email: "email" });
    }
  });

  it("reports required for a name that is empty or only spaces", () => {
    expect(errorsOf(inviteSchema, { ...validInvite, name: "" })).toEqual({ name: "required" });
    expect(errorsOf(inviteSchema, { ...validInvite, name: "   " })).toEqual({ name: "required" });
  });

  it("reports tooLong for a name of more than 80 characters", () => {
    expect(errorsOf(inviteSchema, { ...validInvite, name: "x".repeat(80) })).toEqual({});
    expect(errorsOf(inviteSchema, { ...validInvite, name: "x".repeat(81) })).toEqual({
      name: "tooLong",
    });
  });

  it("reports required for an unknown role", () => {
    expect(errorsOf(inviteSchema, { ...validInvite, role: "guest" })).toEqual({ role: "required" });
  });

  it("does not let anybody be invited as an owner", () => {
    expect(errorsOf(inviteSchema, { ...validInvite, role: "owner" })).toEqual({ role: "required" });
    expect(errorsOf(inviteSchema, { ...validInvite, role: "admin" })).toEqual({});
  });

  it("cuts spaces off the email address", () => {
    expect(inviteSchema.parse({ ...validInvite, email: "  sam@milepost.test " })).toEqual(
      validInvite,
    );
  });
});

describe("signInSchema", () => {
  it("accepts an email and a password", () => {
    const input = { email: "sam@milepost.test", password: "correct horse" };
    expect(signInSchema.parse(input)).toEqual(input);
  });

  it("reports email and required", () => {
    expect(errorsOf(signInSchema, { email: "sam", password: "" })).toEqual({
      email: "email",
      password: "required",
    });
  });
});

describe("previewInputSchema", () => {
  const validPreview = { miles: 80_000, taxes: 5.6, passengers: 1 };

  it("accepts valid numbers, zero included", () => {
    expect(errorsOf(previewInputSchema, validPreview)).toEqual({});
    expect(errorsOf(previewInputSchema, { miles: 0, taxes: 0, passengers: 9 })).toEqual({});
  });

  it("reports miles when they are negative or not whole", () => {
    for (const miles of [-1, 100.5, "80000"]) {
      expect(errorsOf(previewInputSchema, { ...validPreview, miles })).toEqual({ miles: "miles" });
    }
  });

  it("reports taxes when they are negative or not a number", () => {
    for (const taxes of [-0.01, Number.NaN, null]) {
      expect(errorsOf(previewInputSchema, { ...validPreview, taxes })).toEqual({ taxes: "taxes" });
    }
  });

  it("reports passengers outside 1 to 9", () => {
    for (const passengers of [0, 10]) {
      expect(errorsOf(previewInputSchema, { ...validPreview, passengers })).toEqual({
        passengers: "passengers",
      });
    }
  });
});

describe("fieldErrors", () => {
  it("keeps only the first message of a field", () => {
    // A rate above 1 with too many decimals breaks two checks at once.
    const result = priceRuleDraftSchema.safeParse({ ...validDraft, ratePerMile: 1.0000001 });
    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.error.issues.length).toBeGreaterThan(1);
    expect(fieldErrors(result.error)).toEqual({ ratePerMile: "rateTooHigh" });
  });

  it("joins nested paths with dots", () => {
    const draft = { ...validDraft, airlineId: "", match: { type: "label", labels: [] } };
    expect(errorsOf(priceRuleDraftSchema, draft)).toEqual({
      airlineId: "required",
      "match.labels": "labels",
    });
  });

  it("uses an empty key and required when the value is not an object", () => {
    expect(errorsOf(signInSchema, null)).toEqual({ "": "required" });
    expect(errorsOf(searchQuerySchema(TODAY), "EWR-LHR")).toEqual({ "": "required" });
  });

  it("only ever returns known keys", () => {
    const known: readonly string[] = VALIDATION_MESSAGE_KEYS;
    const errors = errorsOf(settingsSchema, {});
    expect(Object.keys(errors)).toHaveLength(7);
    for (const key of Object.values(errors)) {
      expect(known).toContain(key);
    }
  });
});
