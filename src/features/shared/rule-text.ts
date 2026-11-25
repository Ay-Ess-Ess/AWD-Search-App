import type { RuleMatch } from "@/core/types";
import { fill, type Messages } from "@/i18n";

/** What a pricing rule applies to, in words: "All awards", "Business cabin", "Label contains Saver, Promo". */
export function describeMatch(t: Messages, match: RuleMatch): string {
  switch (match.type) {
    case "default":
      return t.pricing.match.default;
    case "promo":
      return t.pricing.match.promo;
    case "cabin":
      return fill(t.pricing.match.cabin, { cabin: t.common.cabins[match.cabin] });
    case "label":
      return fill(t.pricing.match.label, { labels: match.labels.join(", ") });
  }
}
