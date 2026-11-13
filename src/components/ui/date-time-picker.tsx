"use client";

/**
 * A day and a time of day side by side, in the design's controls: the
 * calendar date picker and a dropdown of times every half hour. The value is
 * a wall-clock moment written as "2026-12-10T18:30" ("" while no day is set).
 */
import { DatePicker } from "@/components/ui/date-picker";
import { Dropdown } from "@/components/ui/dropdown";
import type { IsoDate } from "@/core/types";
import { useT } from "@/i18n";

/** "00:00", "00:30" … "23:30". */
const HALF_HOURS = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, "0");
  return `${hours}:${index % 2 === 0 ? "00" : "30"}`;
});

const DEFAULT_TIME = "09:00";

export function DateTimePicker({
  value,
  onValueChange,
  minDay = "",
  id,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
}: {
  value: string;
  onValueChange: (value: string) => void;
  /** The first day that can be chosen ("" for no limit). */
  minDay?: IsoDate | "";
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}) {
  const t = useT();
  const day = value.slice(0, 10);
  const time = value.length >= 16 ? value.slice(11, 16) : DEFAULT_TIME;
  // A time that was typed in before (not on the half-hour grid) stays choosable.
  const times = HALF_HOURS.includes(time) ? HALF_HOURS : [...HALF_HOURS, time].sort();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
      <DatePicker
        id={id}
        value={day}
        min={minDay}
        placeholder={t.ui.datePicker.chooseDay}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        onValueChange={(nextDay) => onValueChange(nextDay === "" ? "" : `${nextDay}T${time}`)}
      />
      <Dropdown
        aria-label={t.ui.timePicker.choose}
        value={time}
        disabled={day === ""}
        align="end"
        options={times.map((option) => ({ value: option, label: option }))}
        onValueChange={(nextTime) => onValueChange(`${day}T${nextTime}`)}
        className="font-mono"
      />
    </div>
  );
}
