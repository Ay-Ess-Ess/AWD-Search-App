/**
 * The wording of audit-log entries. A real server writes these texts when it
 * records a change, so the demo data source does the same: they are stored
 * data, not interface text, which is why they do not live in `src/i18n`.
 */
import { formatRate } from "@/core/pricing";
import type { Cabin, PriceRule, RuleMatch, Settings } from "@/core/types";

/** Switches are logged as "on" or "off". */
export function onOff(value: boolean): string {
  return value ? "on" : "off";
}

const CABIN_NAMES: Record<Cabin, string> = {
  economy: "Economy",
  premium_economy: "Premium economy",
  business: "Business",
  first: "First",
};

/** What a rule applies to: "United · all awards", "United · Business cabin", "United · label Saver, Promo". */
export function ruleTarget(airlineName: string, match: RuleMatch): string {
  switch (match.type) {
    case "default":
      return `${airlineName} · all awards`;
    case "cabin":
      return `${airlineName} · ${CABIN_NAMES[match.cabin]} cabin`;
    case "label":
      return `${airlineName} · label ${match.labels.join(", ")}`;
  }
}

/** The values of one rule version: "0.018 per mile · taxes added · rounded to 0.01 · USD". */
export function ruleValues(
  rule: Pick<PriceRule, "ratePerMile" | "addTaxes" | "rounding" | "currency">,
): string {
  const taxes = rule.addTaxes ? "taxes added" : "taxes not added";
  return `${formatRate(rule.ratePerMile)} per mile · ${taxes} · rounded to ${rule.rounding} · ${rule.currency}`;
}

/** Readable names of the settings, used as the target of a "settings.updated" entry. */
export const SETTING_NAMES: Record<keyof Settings, string> = {
  saveOptions: "Save viewed options",
  retentionDays: "Days to keep options",
  bannerText: "Notice banner",
  disclaimerText: "Disclaimer",
  minExtensionVersion: "Minimum extension version",
  extensionDownloadUrl: "Extension download link",
  overlayMessage: "Overlay message",
};

/** A setting's value as text: switches as "on"/"off", everything else as written. */
export function settingValue(value: Settings[keyof Settings]): string {
  return typeof value === "boolean" ? onOff(value) : String(value);
}

/** Target of the "options.cleared" entry. */
export const CLEARED_OPTIONS_TARGET = "Saved options";
