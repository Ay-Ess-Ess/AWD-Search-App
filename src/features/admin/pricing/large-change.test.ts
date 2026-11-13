import { describe, expect, it } from "vitest";
import { getMessages } from "@/i18n";
import { formatSignedPercent, largeChangeBody } from "./large-change";

const t = getMessages();

describe("formatSignedPercent", () => {
  it("prints one decimal and always a sign", () => {
    expect(formatSignedPercent(0.25)).toBe("+25.0%");
    expect(formatSignedPercent(-0.2)).toBe("-20.0%");
    expect(formatSignedPercent(2 / 3)).toBe("+66.7%");
  });
});

describe("largeChangeBody", () => {
  it("names the old rate, the new rate and the change", () => {
    expect(largeChangeBody(t, 0.018, 0.03)).toBe(
      "The rate changes from 0.018 to 0.03 (+66.7%). Every cash price that uses this rule changes at once.",
    );
    expect(largeChangeBody(t, 0.02, 0.015)).toContain("(-25.0%)");
  });

  it("uses its own sentence when the new rate is zero", () => {
    expect(largeChangeBody(t, 0.018, 0)).toBe(
      "The rate changes from 0.018 to zero. Cash prices that use this rule will be hidden.",
    );
  });

  it("uses its own sentence when the old rate was zero", () => {
    expect(largeChangeBody(t, 0, 0.018)).toBe(
      "The rate changes from zero to 0.018. Cash prices that were hidden will be shown.",
    );
  });
});
