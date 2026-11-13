import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import { connectorHealth } from "@/core/airlines";
import type { Airline, ConnectorHealth } from "@/core/types";
import { RelativeTime } from "@/features/shared/relative-time";
import { fill, type Messages } from "@/i18n";

const TONE: Record<ConnectorHealth, StatusTone> = {
  ok: "success",
  error: "danger",
  idle: "warning",
  unknown: "neutral",
};

/** Splits "Prices last found {time}" around the placeholder so a <time> element can sit in the middle. */
function aroundTime(template: string): [string, string] {
  const [before = "", after = ""] = fill(template, { time: "\u0000" }).split("\u0000");
  return [before, after];
}

/**
 * The health light of an airline's connector with one line of detail:
 * when it last found prices, or when it last failed to read a page.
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
  const health = connectorHealth(airline, now);
  const showError = health === "error" && airline.lastErrorAt !== null;
  const moment = showError ? airline.lastErrorAt : airline.lastOkAt;
  const [before, after] = aroundTime(showError ? t.airlines.lastError : t.airlines.lastOk);

  return (
    <div className="space-y-0.5">
      <StatusDot tone={TONE[health]} label={t.airlines.health[health]} showLabel />
      <p className="text-xs text-fg-muted">
        {moment === null ? (
          t.airlines.noReports
        ) : (
          <>
            {before}
            <RelativeTime value={moment} now={now} />
            {after}
          </>
        )}
      </p>
    </div>
  );
}
