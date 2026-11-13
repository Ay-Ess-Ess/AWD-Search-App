"use client";

/**
 * The dense data table of the UI kit: Table, THead, TBody, Tr, Th and Td.
 *
 * They are thin wrappers around the native table elements, so a table keeps
 * its meaning for screen readers. The only behaviour is the sortable column
 * header in `Th`.
 */
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ComponentProps } from "react";

import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

type CellAlign = "left" | "right" | "center";
type SortState = "asc" | "desc" | "none";

const ALIGN_CLASSES: Record<CellAlign, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

const ARIA_SORT: Record<SortState, "ascending" | "descending" | "none"> = {
  asc: "ascending",
  desc: "descending",
  none: "none",
};

export function Table({
  caption,
  className,
  children,
  ...rest
}: ComponentProps<"table"> & { caption?: string }) {
  // A wide table scrolls sideways inside this box instead of stretching the
  // page. The box can take keyboard focus so it can be scrolled with the
  // arrow keys, and it is announced under the table's name.
  //
  // "relative" matters: text for screen readers (sr-only) is positioned
  // absolutely, and without it such text in a far-right cell would escape
  // this box and make the whole page scroll sideways.
  return (
    <div
      className="relative overflow-x-auto"
      tabIndex={0}
      role={caption !== undefined ? "region" : undefined}
      aria-label={caption}
    >
      <table className={cn("w-full border-collapse text-sm text-fg", className)} {...rest}>
        {caption !== undefined ? <caption className="sr-only">{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}

export function THead({ className, ...rest }: ComponentProps<"thead">) {
  // The header row is the last row of its group, so `Tr` leaves out its own
  // bottom line. This border is the line between the header and the body.
  return <thead className={cn("border-b border-border bg-sunken", className)} {...rest} />;
}

export function TBody({ className, ...rest }: ComponentProps<"tbody">) {
  return <tbody className={className} {...rest} />;
}

export function Tr({
  muted = false,
  className,
  ...rest
}: ComponentProps<"tr"> & { muted?: boolean }) {
  return (
    <tr
      className={cn(
        "border-b border-border transition-colors duration-150 last:border-b-0 hover:bg-sunken",
        // Greyed out, for options that were last seen long ago.
        muted && "text-fg-subtle",
        className,
      )}
      {...rest}
    />
  );
}

/** The arrow next to a sortable column title. */
function SortIcon({ sort }: { sort: SortState }) {
  if (sort === "asc") return <ArrowUp className="size-4" aria-hidden="true" />;
  if (sort === "desc") return <ArrowDown className="size-4" aria-hidden="true" />;
  // A fainter double arrow shows that the column can be sorted but is not right now.
  return <ArrowUpDown className="size-4 text-fg-subtle" aria-hidden="true" />;
}

export function Th({
  align = "left",
  sort,
  onSort,
  className,
  children,
  ...rest
}: ComponentProps<"th"> & {
  align?: CellAlign;
  /** Give a value (even "none") to make the column sortable. */
  sort?: SortState;
  onSort?: () => void;
}) {
  const t = useT();
  const cellClasses = cn(
    "px-3 py-2 text-xs font-medium whitespace-nowrap text-fg-muted",
    ALIGN_CLASSES[align],
    className,
  );

  if (sort === undefined) {
    return (
      <th scope="col" className={cellClasses} {...rest}>
        {children}
      </th>
    );
  }

  const sortDescriptions: Record<SortState, string> = {
    asc: t.ui.sortAscending,
    desc: t.ui.sortDescending,
    none: t.ui.sortNone,
  };

  return (
    <th scope="col" aria-sort={ARIA_SORT[sort]} className={cellClasses} {...rest}>
      {/* The negative margin lets the button be 24px tall (easy to hit) without making the header row taller. */}
      <button
        type="button"
        onClick={onSort}
        className="-my-1 inline-flex min-h-6 items-center gap-1 rounded-sm font-medium hover:text-fg"
      >
        {children}
        <SortIcon sort={sort} />
        <span className="sr-only">{sortDescriptions[sort]}</span>
      </button>
    </th>
  );
}

export function Td({
  align,
  numeric = false,
  className,
  ...rest
}: ComponentProps<"td"> & { align?: CellAlign; numeric?: boolean }) {
  // Numbers line up on the right unless the caller asks for something else.
  const resolvedAlign = align ?? (numeric ? "right" : "left");

  return (
    <td
      className={cn(
        "px-3 py-2 align-middle",
        ALIGN_CLASSES[resolvedAlign],
        // Digits of equal width, on one line, so a column of amounts can be compared at a glance.
        numeric && "whitespace-nowrap tabular-nums",
        className,
      )}
      {...rest}
    />
  );
}
