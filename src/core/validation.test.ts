/** Tests for the form checks. Every expected value is a key of the validation texts. */
import { describe, expect, it } from "vitest";
import type { z } from "zod";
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

const validQuery = {
  origin: "EWR",
  destination: "LHR",
  date: "2026-12-01",
  cabin: "business",
  passengers: 1,
};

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
    expect(VALIDATION_MESSAGE_KEYS).toHaveLength(17);
  });
});

describe("searchQuerySchema", () => {
  const schema = searchQuerySchema(TODAY);

  it("accepts a valid search and returns it unchanged", () => {
    expect(schema.parse(validQuery)).toEqual(validQuery);
  });

  it("accepts today and up to nine passengers", () => {
    expect(errorsOf(schema, { ...validQuery, date: TODAY, passengers: 9 })).toEqual({});
  });

  it("reports airport for codes that are not three upper-case letters", () => {
    for (const origin of ["", "EW", "EWRX", "ewr", "E1R", 5, undefined]) {
      expect(errorsOf(schema, { ...validQuery, origin })).toEqual({ origin: "airport" });
    }
    expect(errorsOf(schema, { ...validQuery, destination: "london" })).toEqual({
      destination: "airport",
    });
  });

  it("reports sameAirport on the destination", () => {
    expect(errorsOf(schema, { ...validQuery, destination: "EWR" })).toEqual({
      destination: "sameAirport",
    });
  });

  it("reports sameAirport together with the mistakes in other fields", () => {
    // Otherwise the message would only show up after the date was corrected.
    expect(errorsOf(schema, { ...validQuery, destination: "EWR", date: "2026-02-30" })).toEqual({
      destination: "sameAirport",
      date: "date",
    });
    expect(errorsOf(schema, { origin: "EWR", destination: "EWR" })).toEqual({
      destination: "sameAirport",
      date: "date",
      cabin: "required",
      passengers: "passengers",
    });
  });

  it("reports airport rather than sameAirport when both fields are empty", () => {
    expect(errorsOf(schema, { ...validQuery, origin: "", destination: "" })).toEqual({
      origin: "airport",
      destination: "airport",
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
      expect(errorsOf(schema, { ...validQuery, date })).toEqual({ date: "date" });
    }
  });

  it("gives a date that does not exist one message, not a second one about the past", () => {
    const result = schema.safeParse({ ...validQuery, date: "2020-02-30" });
    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.error.issues.map((issue) => issue.message)).toEqual(["date"]);
  });

  it("reports datePast for a day before today", () => {
    expect(errorsOf(schema, { ...validQuery, date: "2026-11-12" })).toEqual({ date: "datePast" });
    expect(errorsOf(schema, { ...validQuery, date: "2025-12-31" })).toEqual({ date: "datePast" });
  });

  it("reports passengers outside 1 to 9 or not whole", () => {
    for (const passengers of [0, 10, 1.5, -1, "2", Number.NaN, undefined]) {
      expect(errorsOf(schema, { ...validQuery, passengers })).toEqual({ passengers: "passengers" });
    }
  });

  it("reports required for an unknown cabin", () => {
    expect(errorsOf(schema, { ...validQuery, cabin: "cockpit" })).toEqual({ cabin: "required" });
  });

  it("reports every field of an empty form at once", () => {
    expect(errorsOf(schema, {})).toEqual({
      origin: "airport",
      destination: "airport",
      date: "date",
      cabin: "required",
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
