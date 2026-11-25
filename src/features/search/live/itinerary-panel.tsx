"use client";

/**
 * The itinerary a flight opens inline, at the bottom of its card: a dark,
 * monospace panel that lists the trip segment by segment the way a Sabre
 * display reads (carrier, flight, booking class, city pair, times, equipment,
 * cabin), with the layovers between segments and a "Copy for Sabre" button
 * that puts the segment-sell lines on the clipboard.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { dayOffset } from "@/core/format";
import { isPromoOption } from "@/core/pricing";
import { sabreDate, sabreDayCode, sabreItinerary, sabreTime } from "@/core/sabre";
import type { AwardOption, Cabin, FlightSegment, LocalDateTime } from "@/core/types";
import { fill, useT } from "@/i18n";

/** The one-letter cabin code shown in the CAB column. */
const CABIN_LETTER: Record<Cabin, string> = {
  economy: "E",
  premium_economy: "P",
  business: "J",
  first: "F",
};

/** Minutes as "H:MM", the way Sabre shows a flight or connection time. */
function hoursMinutes(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Wall-clock minutes between two local times at the same airport (a layover). */
function minutesBetween(from: LocalDateTime, to: LocalDateTime): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 60_000);
}

const HEADERS = ["#", "AL", "FLT", "RBD", "DATE", "FROM", "TO", "DEP", "ARR", "FLY", "EQP", "CAB"];

function SegmentRows({ segments, cabin }: { segments: readonly FlightSegment[]; cabin: Cabin }) {
  const t = useT();
  return (
    <>
      {segments.map((segment, index) => {
        const plusDays = dayOffset(segment.departsAt, segment.arrivesAt);
        const layover =
          index > 0 ? minutesBetween(segments[index - 1].arrivesAt, segment.departsAt) : null;
        return (
          <tbody key={`${segment.carrier}${segment.flightNumber}-${segment.departsAt}`}>
            {layover !== null ? (
              <tr className="text-[#7d8597]">
                <td />
                <td colSpan={HEADERS.length - 1} className="py-0.5 pl-2 italic">
                  {fill(t.search.results.itinerary.connection, {
                    time: hoursMinutes(layover),
                    airport: segment.origin,
                  })}
                </td>
              </tr>
            ) : null}
            <tr className="[&>td]:px-2 [&>td]:py-1 [&>td]:align-top">
              <td className="text-[#7d8597]">{index + 1}</td>
              <td className="font-bold text-[#8ab4ff]">{segment.carrier}</td>
              <td>{segment.flightNumber}</td>
              <td className="font-bold text-[#c4b5fd]">{segment.bookingClass ?? "—"}</td>
              <td>
                {sabreDate(segment.departsAt)}{" "}
                <span className="text-[#7d8597]">{sabreDayCode(segment.departsAt)}</span>
              </td>
              <td className="font-bold text-[#c4b5fd]">{segment.origin}</td>
              <td className="font-bold text-[#c4b5fd]">{segment.destination}</td>
              <td>{sabreTime(segment.departsAt)}</td>
              <td>
                {sabreTime(segment.arrivesAt)}
                {plusDays !== 0 ? (
                  <sup className="ml-0.5 text-[#7d8597]">
                    {plusDays > 0 ? `+${plusDays}` : `−${-plusDays}`}
                  </sup>
                ) : null}
              </td>
              <td className="text-[#9aa5b1]">
                {segment.travelMinutes !== null ? hoursMinutes(segment.travelMinutes) : "—"}
              </td>
              <td className="text-[#9aa5b1]">{segment.equipment ?? "—"}</td>
              <td className="font-bold text-[#86efac]">{CABIN_LETTER[cabin]}</td>
            </tr>
          </tbody>
        );
      })}
    </>
  );
}

export function ItineraryPanel({
  option,
  passengers,
}: {
  option: AwardOption;
  passengers: number;
}) {
  const t = useT();
  const texts = t.search.results;
  const [copied, setCopied] = useState(false);

  const segments = option.segments ?? [];
  const hasSegments = segments.length > 0;
  const sabreText = hasSegments ? sabreItinerary(segments, passengers) : "";

  // The total journey time only when every segment's flight time is known
  // (otherwise local times across time zones would add up to the wrong total).
  const flyKnown = hasSegments && segments.every((segment) => segment.travelMinutes !== null);
  const totalMinutes = flyKnown
    ? segments.reduce((sum, segment) => sum + (segment.travelMinutes ?? 0), 0) +
      segments
        .slice(1)
        .reduce(
          (sum, segment, index) =>
            sum + minutesBetween(segments[index].arrivesAt, segment.departsAt),
          0,
        )
    : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(sabreText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setCopied(false);
    }
  }

  if (!hasSegments) {
    return <p className="text-sm text-fg-muted">{texts.itinerary.noSegments}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg bg-[#0b0e14] p-3">
        <table className="w-full border-collapse text-left font-mono text-[12px] leading-5 whitespace-nowrap text-[#dfe4ea]">
          <thead>
            <tr className="[&>th]:px-2 [&>th]:pb-1.5 [&>th]:font-semibold [&>th]:text-[#7d8597]">
              {HEADERS.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <SegmentRows segments={segments} cabin={option.cabin} />
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {totalMinutes !== null ? (
          <p className="text-sm font-semibold text-fg-muted">
            {fill(texts.itinerary.total, { time: hoursMinutes(totalMinutes) })}
          </p>
        ) : (
          <span />
        )}
        <Button variant="primary" onClick={copy}>
          {copied ? texts.itinerary.copied : texts.itinerary.copy}
        </Button>
      </div>
    </div>
  );
}

/** Kept here so the card and the panel agree on when a flight shows a promo. */
export function hasPromo(option: AwardOption): boolean {
  return isPromoOption(option);
}
