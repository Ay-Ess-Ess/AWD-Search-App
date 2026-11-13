"use client";

/**
 * One flight in the live results, as in the design's results list: departure
 * and arrival times with the airports, the stops on a line between them, the
 * operating airlines, cabin and seats left; on the right the program and its
 * award label, the miles plus taxes and our cash value in the lime box.
 */
import { dayOffset, formatMiles, formatMoney, formatTimeOfDay } from "@/core/format";
import { formatRate } from "@/core/pricing";
import { fill, plural, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import type { PricedOption } from "./option-filters";

export function AwardOptionCard({
  priced,
  passengers,
  airlineName,
}: {
  priced: PricedOption;
  passengers: number;
  /** The airline searched. Segments flown by any other airline are "partner-operated". */
  airlineName: string;
}) {
  const t = useT();
  const texts = t.search.results;
  const { option, price } = priced;
  const days = dayOffset(option.departsAt, option.arrivesAt);
  const partner = option.operatingAirlines.some((airline) => airline !== airlineName);
  const fewSeats = option.seatsLeft !== null && option.seatsLeft < passengers;
  const isSaver = option.awardLabel !== null && /saver/i.test(option.awardLabel);

  return (
    <article className="flex flex-wrap items-center gap-x-7 gap-y-3.5 rounded-lg border border-border bg-surface px-[18px] py-4">
      <div className="min-w-0 flex-[3_1_340px]">
        <div className="grid max-w-[460px] grid-cols-[auto_minmax(48px,1fr)_auto] items-center gap-3.5">
          <div>
            <div className="font-mono text-[22px] font-bold tracking-[-0.03em]">
              {formatTimeOfDay(option.departsAt)}
            </div>
            <div className="text-sm font-semibold text-fg-muted">{option.origin}</div>
          </div>
          <div className="text-center">
            <div className="relative my-[5px] h-0.5 bg-border">
              {option.stops > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-[-3px] left-1/2 -ml-1 size-2 rounded-full border-2 border-fg bg-surface"
                />
              ) : null}
            </div>
            <div className="text-xs font-semibold">
              {option.stops === 0
                ? texts.nonstop
                : `${plural(option.stops, texts.stops)} · ${option.stopAirports.join(", ")}`}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-[22px] font-bold tracking-[-0.03em]">
              {formatTimeOfDay(option.arrivesAt)}
              {days !== 0 ? (
                <sup className="text-[11px] text-fg-muted">
                  {fill(texts.nextDay, { days: days > 0 ? days : `−${-days}` })}
                </sup>
              ) : null}
            </div>
            <div className="text-sm font-semibold text-fg-muted">{option.destination}</div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm">
          <span className="font-semibold">{option.operatingAirlines.join(" + ")}</span>
          <span className="font-mono text-xs text-fg-muted">
            {option.flightNumbers.join(" · ")}
          </span>
          <span className="rounded-sm border border-border px-[7px] py-px text-xs font-semibold">
            {t.common.cabins[option.cabin]}
          </span>
          {partner ? (
            <span className="rounded-sm border border-border px-[7px] py-px text-xs font-semibold">
              {texts.partner}
            </span>
          ) : null}
          {option.seatsLeft !== null ? (
            <span
              className={cn(
                "inline-flex items-center gap-[5px] font-bold",
                fewSeats ? "text-danger" : "text-warning",
              )}
            >
              <span aria-hidden="true" className="size-[7px] rounded-full bg-current" />
              {plural(option.seatsLeft, texts.seatsLeft)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="grid flex-[1_1_220px] justify-items-end gap-1 text-right">
        <div className="flex flex-wrap items-center justify-end gap-1.5 text-sm">
          <span className="font-semibold">{airlineName}</span>
          <span
            className={cn(
              "rounded-sm border px-[7px] py-px text-xs font-bold",
              isSaver ? "border-accent bg-accent text-on-accent" : "border-border",
            )}
          >
            {option.awardLabel ?? texts.standardAward}
          </span>
        </div>
        <div className="whitespace-nowrap">
          <span className="font-mono text-[22px] font-bold tracking-[-0.03em]">
            {formatMiles(option.miles)}
          </span>{" "}
          <span className="text-sm text-fg-muted">
            {fill(texts.plusTaxes, {
              unit: texts.miles,
              taxes: formatMoney(option.taxes, option.taxesCurrency),
            })}
          </span>
        </div>
        {price.status === "priced" ? (
          <>
            <div className="rounded-[8px] bg-accent px-2.5 py-1 font-mono text-lg font-bold tracking-[-0.02em] text-on-accent">
              {formatMoney(price.total, price.currency)}
            </div>
            <div className="text-xs text-fg-muted">
              {fill(texts.perMile, { rate: formatRate(price.rule.ratePerMile) })}
              {passengers > 1 ? ` · ${fill(texts.forTravellers, { count: passengers })}` : null}
            </div>
          </>
        ) : (
          <div className="text-sm font-semibold text-fg-muted">
            {price.status === "hidden" ? texts.hidden : texts.noRule}
          </div>
        )}
      </div>
    </article>
  );
}
