"use client";

/**
 * What one flight's live search shows, as in the design's results list:
 * a "Reading United…" box while it runs, the sort and filter chips, the
 * count with the lowest cash value, and one card per flight. A failure or
 * an empty day gets its own box with "Try again".
 */
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { CABINS } from "@/core/types";
import { formatDayLabel, formatMoney, formatRelativeTime } from "@/core/format";
import { priceOption } from "@/core/pricing";
import { usePriceRules } from "@/data/hooks";
import { fill, plural, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { AwardOptionCard } from "./award-option-card";
import {
  applyFilters,
  countByCabin,
  defaultFilters,
  lowestCash,
  OPTION_SORTS,
  type OptionFilters,
  type PricedOption,
} from "./option-filters";
import type { LegSearch } from "./use-live-search";

const BOX_CLASSES = "mt-3.5 rounded-lg px-[18px] py-7 text-center";

function MessageBox({
  title,
  body,
  dashed = false,
  action,
}: {
  title: string;
  body?: string;
  dashed?: boolean;
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        BOX_CLASSES,
        dashed ? "border border-dashed border-border" : "border border-border bg-surface",
      )}
    >
      <div className="text-lg font-extrabold">{title}</div>
      {body ? <div className="mt-1.5 text-sm text-fg-muted">{body}</div> : null}
      {action ? <div className="mt-3.5">{action}</div> : null}
    </div>
  );
}

/** The small capitals before a row of chips ("SORT"). The chip group names itself for screen readers. */
function RowLabel({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="label-caps mr-0.5">
      {children}
    </span>
  );
}

/** Shows every flight again, keeping the sort. */
function clearedFilters(current: OptionFilters): OptionFilters {
  return { sort: current.sort, nonstopOnly: false, enoughSeats: false, cabin: "all" };
}

/** A chip that is on or off, as the design's "Nonstop only". */
function ToggleChip({
  label,
  pressed,
  onToggle,
}: {
  label: string;
  pressed: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      className={cn(
        "min-h-[38px] rounded-full border px-[13px] text-sm font-semibold transition-colors duration-150",
        pressed ? "border-fg bg-fg text-bg" : "border-border bg-surface text-fg hover:border-fg",
      )}
    >
      {label}
    </button>
  );
}

function ResultsList({
  legSearch,
  options,
  airlineName,
  now,
}: {
  legSearch: LegSearch;
  options: PricedOption[];
  airlineName: string;
  now: Date;
}) {
  const t = useT();
  const texts = t.search.results;
  const { leg } = legSearch;
  const [filters, setFilters] = useState<OptionFilters>(() =>
    defaultFilters(
      options.map((priced) => priced.option),
      leg.cabin,
    ),
  );
  const shown = applyFilters(options, filters, leg.passengers);
  const lowest = lowestCash(shown);
  const cabinCounts = countByCabin(options);
  const result = legSearch.result;

  const countText = [
    fill(texts.count, { shown: shown.length, total: options.length }),
    lowest !== null && lowest.price.status === "priced"
      ? fill(texts.lowest, { price: formatMoney(lowest.price.total, lowest.price.currency) })
      : null,
    result?.ok
      ? fill(texts.searchedWith, {
          airline: airlineName,
          account: result.accountLabel,
          time: formatRelativeTime(result.searchedAt, now),
        })
      : null,
  ]
    .filter((part) => part !== null)
    .join(" · ");

  return (
    <>
      <div className="mt-[18px] flex flex-wrap items-center gap-2">
        <RowLabel>{texts.sort}</RowLabel>
        <ChipGroup
          label={texts.sort}
          value={filters.sort}
          onValueChange={(value) => {
            const sort = OPTION_SORTS.find((candidate) => candidate === value);
            if (sort) setFilters((current) => ({ ...current, sort }));
          }}
          options={OPTION_SORTS.map((sort) => ({ value: sort, label: texts.sorts[sort] }))}
        />
        <span aria-hidden="true" className="mx-1 h-[22px] w-px bg-border" />
        <ToggleChip
          label={texts.nonstopOnly}
          pressed={filters.nonstopOnly}
          onToggle={() =>
            setFilters((current) => ({ ...current, nonstopOnly: !current.nonstopOnly }))
          }
        />
        <ToggleChip
          label={texts.enoughSeats}
          pressed={filters.enoughSeats}
          onToggle={() =>
            setFilters((current) => ({ ...current, enoughSeats: !current.enoughSeats }))
          }
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <RowLabel>{texts.cabin}</RowLabel>
        <ChipGroup
          label={texts.cabin}
          value={filters.cabin}
          onValueChange={(value) => {
            const cabin = value === "all" ? "all" : CABINS.find((candidate) => candidate === value);
            if (cabin) setFilters((current) => ({ ...current, cabin }));
          }}
          options={[
            { value: "all", label: texts.allCabins, count: options.length },
            ...CABINS.filter((cabin) => cabinCounts.has(cabin)).map((cabin) => ({
              value: cabin,
              label: t.common.cabins[cabin],
              count: cabinCounts.get(cabin),
            })),
          ]}
        />
      </div>

      <p className="mt-4 mb-2 text-sm text-fg-muted" aria-live="polite">
        {countText}
      </p>

      {shown.length > 0 ? (
        <ul className="grid gap-2.5">
          {shown.map((priced) => (
            <li
              key={`${priced.option.flightNumbers.join("-")}-${priced.option.departsAt}-${priced.option.cabin}-${priced.option.miles}`}
            >
              <AwardOptionCard
                priced={priced}
                passengers={leg.passengers}
                airlineName={airlineName}
              />
            </li>
          ))}
        </ul>
      ) : (
        <MessageBox
          dashed
          title={texts.noMatchTitle}
          action={<Button onClick={() => setFilters(clearedFilters)}>{texts.clearFilters}</Button>}
        />
      )}
    </>
  );
}

export function LegResults({
  legSearch,
  airlineName,
  airlineId,
  now,
  onRetry,
}: {
  legSearch: LegSearch;
  airlineName: string;
  airlineId: string;
  now: Date;
  onRetry: () => void;
}) {
  const t = useT();
  const texts = t.search.results;
  const rules = usePriceRules();
  const { leg, state, result } = legSearch;

  if (state === "waiting") {
    return <MessageBox title={texts.stepStates.waiting} body={texts.waitingBody} />;
  }
  if (state === "searching" || result === null) {
    return (
      <div role="status" className={cn(BOX_CLASSES, "border border-border bg-surface")}>
        <div className="text-lg font-extrabold">
          {fill(texts.loadingTitle, { airline: airlineName })}
        </div>
        <div className="mt-1.5 text-sm text-fg-muted">
          {fill(texts.loadingBody, { airline: airlineName })}
        </div>
      </div>
    );
  }

  const retry = (
    <Button variant="primary" onClick={onRetry}>
      {texts.tryAgain}
    </Button>
  );

  if (!result.ok) {
    const failure = texts.failures[result.reason];
    return (
      <MessageBox
        dashed
        title={fill(failure.title, { airline: airlineName })}
        body={fill(failure.body, { airline: airlineName })}
        action={retry}
      />
    );
  }

  if (result.options.length === 0) {
    return (
      <MessageBox
        dashed
        title={fill(texts.noneTitle, { date: formatDayLabel(leg.date, false) })}
        body={fill(texts.noneBody, { airline: airlineName })}
        action={retry}
      />
    );
  }

  const priced: PricedOption[] = result.options.map((option) => ({
    option,
    price: priceOption(
      {
        miles: option.miles,
        taxes: option.taxes,
        taxesCurrency: option.taxesCurrency,
        passengers: leg.passengers,
      },
      { airlineId, cabin: option.cabin, awardLabel: option.awardLabel },
      rules.data ?? [],
      now,
    ),
  }));

  // A new answer starts with fresh filters.
  return (
    <ResultsList
      key={result.searchedAt}
      legSearch={legSearch}
      options={priced}
      airlineName={airlineName}
      now={now}
    />
  );
}

/** The short state of a flight on its step card: "Searching…", "12 flights" … */
export function legStateText(legSearch: LegSearch, t: ReturnType<typeof useT>): string {
  const states = t.search.results.stepStates;
  if (legSearch.state === "waiting") return states.waiting;
  if (legSearch.state === "searching" || legSearch.result === null) return states.searching;
  if (!legSearch.result.ok) return states.failed;
  return plural(legSearch.result.options.length, states.found);
}
