import { connectorHealth } from "@/core/airlines";
import type { Airline, ConnectorHealth } from "@/core/types";
import { RelativeTime } from "@/features/shared/relative-time";
import { fill, type Messages } from "@/i18n";
import { cn } from "@/lib/cn";

/** The colour of the dot and of the health words, as in the design. */
const TONE_CLASSES: Record<ConnectorHealth | "off", { dot: string; text: string }> = {
  ok: { dot: "bg-success", text: "text-success" },
  error: { dot: "bg-danger", text: "text-danger" },
  idle: { dot: "bg-warning", text: "text-warning" },
  unknown: { dot: "bg-border", text: "text-fg-muted" },
  off: { dot: "bg-border", text: "text-fg-muted" },
};

/** Splits "Last prices {time}" around the placeholder so a <time> element can sit in the middle. */
function aroundTime(template: string): [string, string] {
  const [before = "", after = ""] = fill(template, { time: "\u0000" }).split("\u0000");
  return [before, after];
}

/** How an airline's connector is doing, in words, with its colours. A switched-off airline says so. */
export function healthOf(airline: Airline, now: Date, t: Messages) {
  const health = airline.enabled ? connectorHealth(airline, now) : "off";
  const words = health === "off" ? t.airlines.switchedOff : t.airlines.health[health];
  return { health, words, ...TONE_CLASSES[health] };
}

/** "Last prices 12 min. ago" (or the last problem, while the connector is failing). */
export function LastReport({ airline, now, t }: { airline: Airline; now: Date; t: Messages }) {
  const health = connectorHealth(airline, now);
  const showError = health === "error" && airline.lastErrorAt !== null;
  const moment = showError ? airline.lastErrorAt : airline.lastOkAt;
  if (moment === null) return <>{t.airlines.noReports}</>;

  const [before, after] = aroundTime(showError ? t.airlines.lastError : t.airlines.lastOk);
  return (
    <>
      {before}
      <RelativeTime value={moment} now={now} />
      {after}
    </>
  );
}

/** The coloured dot of the design. The words next to it carry the meaning. */
export function HealthDot({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", className)} />;
}

/**
 * The health of an airline's connector as the Airlines page shows it: a dot,
 * the state in bold colour, and when it last found prices under it.
 */
export function ConnectorHealthLight({
  airline,
  now,
  t,
}: {
  airline: Airline;
  now: Date;
  t: Messages;
}) {
  const state = healthOf(airline, now, t);

  return (
    <span className="flex items-center gap-2.5">
      <HealthDot className={cn("size-3", state.dot)} />
      <span>
        <span className={cn("block font-bold", state.text)}>{state.words}</span>
        <span className="block text-sm text-fg-muted">
          <LastReport airline={airline} now={now} t={t} />
        </span>
      </span>
    </span>
  );
}
