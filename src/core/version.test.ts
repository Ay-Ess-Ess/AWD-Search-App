/** Tests for version comparison. */
import { describe, expect, it } from "vitest";
import { compareVersions, isVersionBelow } from "./version";

describe("compareVersions", () => {
  it("compares numbers, not text", () => {
    expect(compareVersions("1.10.0", "1.9.3")).toBe(1);
    expect(compareVersions("1.9.3", "1.10.0")).toBe(-1);
  });

  it("is 0 for equal versions", () => {
    expect(compareVersions("1.2.3", "1.2.3")).toBe(0);
  });

  it("looks at the major, then the minor, then the patch number", () => {
    expect(compareVersions("2.0.0", "1.99.99")).toBe(1);
    expect(compareVersions("1.2.0", "1.3.0")).toBe(-1);
    expect(compareVersions("1.2.4", "1.2.3")).toBe(1);
  });

  it("counts missing parts as 0", () => {
    expect(compareVersions("1.2", "1.2.0")).toBe(0);
    expect(compareVersions("1", "1.0.1")).toBe(-1);
    expect(compareVersions("1.2.0.1", "1.2")).toBe(1);
  });

  it("ignores leading zeros and spaces around the version", () => {
    expect(compareVersions("01.02.03", "1.2.3")).toBe(0);
    expect(compareVersions(" 1.2.3 ", "1.2.3")).toBe(0);
  });

  it("treats input that is not numeric as 0.0.0", () => {
    expect(compareVersions("abc", "0.0.0")).toBe(0);
    expect(compareVersions("", "0.0.1")).toBe(-1);
    expect(compareVersions("1.2.3-beta", "0.0.1")).toBe(-1);
    expect(compareVersions("v2.0.0", "1.0.0")).toBe(-1);
    expect(compareVersions("1..2", "0.0.1")).toBe(-1);
    expect(compareVersions("1.0.0", "nonsense")).toBe(1);
  });
});

describe("isVersionBelow", () => {
  it("is true only for an older version", () => {
    expect(isVersionBelow("1.9.3", "1.10.0")).toBe(true);
    expect(isVersionBelow("1.10.0", "1.10.0")).toBe(false);
    expect(isVersionBelow("1.10.1", "1.10.0")).toBe(false);
  });

  it("is true for a version that cannot be read", () => {
    expect(isVersionBelow("unknown", "1.0.0")).toBe(true);
  });
});
