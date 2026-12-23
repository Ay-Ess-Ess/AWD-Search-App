/** Tests for quote(): the words of United's page shown to the admin. */
import { describe, expect, it } from "vitest";
import { quote } from "../util";
import { GENERIC_ERROR } from "./page-verdict";

describe("quote", () => {
  it("keeps only United's message, not the page around it", () => {
    const page = [
      "Accessibility statement: this is an external site that may or may not meet accessibility guidelines.",
      "Copyright © 2026 United Airlines, Inc. All rights reserved.",
      "Sign in for the best experience",
      "Something went wrong",
      "Sorry, something went wrong. Please try again.",
      "Email or MileagePlus® number",
    ].join("\n");
    expect(quote(page, GENERIC_ERROR)).toBe(
      "Something went wrong. Sorry, something went wrong. Please try again.",
    );
  });

  it("returns a long line alone, cut to 200 characters", () => {
    const line = `Your account is locked. ${"x".repeat(300)}`;
    const words = quote(`Header\n${line}\nFooter`, /account is locked/i);
    expect(words.startsWith("Your account is locked.")).toBe(true);
    expect(words).toHaveLength(200);
  });

  it("quotes a match that spans lines", () => {
    const page = "Access Denied\nYou don't have permission.\nReference #18.abc";
    expect(quote(page, /access denied[\s\S]{0,400}reference\s*#/i)).toBe(
      "Access Denied You don't have permission. Reference #",
    );
  });

  it("returns nothing when the words are not on the page", () => {
    expect(quote("All fine", GENERIC_ERROR)).toBe("");
  });
});
