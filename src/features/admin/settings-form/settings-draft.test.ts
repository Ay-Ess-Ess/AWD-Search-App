import { describe, expect, it } from "vitest";
import type { Settings } from "@/core/types";
import { changedFields, checkSettingsChanges, hasChanges } from "./settings-draft";

const loaded: Settings = {
  saveOptions: true,
  retentionDays: 30,
  bannerText: "",
  disclaimerText: "Not affiliated with any airline.",
  minExtensionVersion: "1.2.0",
  extensionDownloadUrl: "https://example.com/extension.zip",
  overlayMessage: "Prices are estimates.",
};

describe("changedFields", () => {
  it("returns nothing for an empty draft", () => {
    expect(changedFields(loaded, {})).toEqual({});
  });

  it("leaves out fields that are equal to the loaded value", () => {
    const draft: Partial<Settings> = { saveOptions: true, retentionDays: 30, bannerText: "" };
    expect(changedFields(loaded, draft)).toEqual({});
  });

  it("returns only the fields that differ", () => {
    const draft: Partial<Settings> = { saveOptions: false, retentionDays: 30 };
    expect(changedFields(loaded, draft)).toEqual({ saveOptions: false });
  });

  it("keeps a text that was emptied", () => {
    expect(changedFields(loaded, { overlayMessage: "" })).toEqual({ overlayMessage: "" });
  });

  it("treats a number field that was cleared (not a number) as changed", () => {
    const changes = changedFields(loaded, { retentionDays: Number.NaN });
    expect(Object.keys(changes)).toEqual(["retentionDays"]);
  });

  it("notices a value that was typed and then typed back", () => {
    const edited = changedFields(loaded, { bannerText: "Maintenance tonight" });
    const typedBack = changedFields(loaded, { ...edited, bannerText: "" });
    expect(typedBack).toEqual({});
  });

  it("does not change the objects it is given", () => {
    const draft: Partial<Settings> = { retentionDays: 14 };
    changedFields(loaded, draft);
    expect(draft).toEqual({ retentionDays: 14 });
    expect(loaded.retentionDays).toBe(30);
  });
});

describe("hasChanges", () => {
  it("is false for no changes and true for at least one", () => {
    expect(hasChanges({})).toBe(false);
    expect(hasChanges({ saveOptions: false })).toBe(true);
  });
});

describe("checkSettingsChanges", () => {
  it("accepts valid changes", () => {
    expect(checkSettingsChanges({ retentionDays: 14, bannerText: "Hello" })).toEqual({});
  });

  it("accepts an empty download link, which means: no link yet", () => {
    expect(checkSettingsChanges({ extensionDownloadUrl: "" })).toEqual({});
  });

  it("names the message for each field that is wrong", () => {
    const problems = checkSettingsChanges({
      retentionDays: 0,
      minExtensionVersion: "1.2",
      extensionDownloadUrl: "http://example.com/extension.zip",
      overlayMessage: "a".repeat(121),
    });
    expect(problems).toEqual({
      retentionDays: "retentionDays",
      minExtensionVersion: "version",
      extensionDownloadUrl: "url",
      overlayMessage: "tooLong",
    });
  });

  it("refuses a days field that was cleared or holds a fraction", () => {
    expect(checkSettingsChanges({ retentionDays: Number.NaN })).toEqual({
      retentionDays: "retentionDays",
    });
    expect(checkSettingsChanges({ retentionDays: 1.5 })).toEqual({
      retentionDays: "retentionDays",
    });
  });
});
