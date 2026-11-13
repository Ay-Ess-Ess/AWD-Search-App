/** Tests for connector health. */
import { describe, expect, it } from "vitest";
import type { Airline } from "../types";
import { IDLE_AFTER_DAYS, connectorHealth } from "./health";

const NOW = new Date("2026-11-13T09:30:00.000Z");
const DAY = 86_400_000;

/** An ISO moment that lies `ms` milliseconds before NOW. */
function ago(ms: number): string {
  return new Date(NOW.getTime() - ms).toISOString();
}

function airlineWith(lastOkAt: string | null, lastErrorAt: string | null): Airline {
  return {
    id: "airline-united",
    code: "united",
    name: "United",
    enabled: true,
    sitePatterns: [],
    connectorMinVersion: "1.0.0",
    lastOkAt,
    lastErrorAt,
  };
}

describe("connectorHealth", () => {
  it("waits seven days before calling a connector idle", () => {
    expect(IDLE_AFTER_DAYS).toBe(7);
  });

  it("is unknown when the connector never reported anything", () => {
    expect(connectorHealth(airlineWith(null, null), NOW)).toBe("unknown");
  });

  it("is error when only a failure exists", () => {
    expect(connectorHealth(airlineWith(null, ago(60_000)), NOW)).toBe("error");
  });

  it("is error when the failure is later than the last success", () => {
    expect(connectorHealth(airlineWith(ago(2 * DAY), ago(DAY)), NOW)).toBe("error");
  });

  it("stays error even when the last success is very old", () => {
    expect(connectorHealth(airlineWith(ago(30 * DAY), ago(DAY)), NOW)).toBe("error");
  });

  it("is ok when the last success is later than the failure", () => {
    expect(connectorHealth(airlineWith(ago(DAY), ago(2 * DAY)), NOW)).toBe("ok");
  });

  it("is ok when success and failure share the same moment", () => {
    expect(connectorHealth(airlineWith(ago(DAY), ago(DAY)), NOW)).toBe("ok");
  });

  it("is ok when it worked recently and never failed", () => {
    expect(connectorHealth(airlineWith(ago(60_000), null), NOW)).toBe("ok");
  });

  it("is ok one millisecond before seven days", () => {
    expect(connectorHealth(airlineWith(ago(7 * DAY - 1), null), NOW)).toBe("ok");
  });

  it("is idle at exactly seven days", () => {
    expect(connectorHealth(airlineWith(ago(7 * DAY), null), NOW)).toBe("idle");
  });

  it("is idle after seven days, also when an older failure exists", () => {
    expect(connectorHealth(airlineWith(ago(8 * DAY), ago(9 * DAY)), NOW)).toBe("idle");
  });
});
