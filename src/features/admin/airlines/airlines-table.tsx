"use client";

/** The table on the Airlines page: one row per airline. */
import { Table, TBody, Th, THead, Tr } from "@/components/ui/table";
import type { Airline } from "@/core/types";
import { useT } from "@/i18n";

import { AirlineRow } from "./airline-row";

export function AirlinesTable({
  airlines,
  now,
  switchesLocked,
  onSwitch,
}: {
  airlines: readonly Airline[];
  now: Date;
  switchesLocked: boolean;
  onSwitch: (airline: Airline, enabled: boolean) => void;
}) {
  const t = useT();
  const columns = t.adminAirlines.columns;

  return (
    // The minimum width keeps the four columns readable on a phone: the table
    // then scrolls sideways inside its own box instead of squeezing the text.
    <Table caption={t.adminAirlines.title} className="min-w-160">
      <THead>
        <Tr>
          <Th>{columns.airline}</Th>
          <Th>{columns.connector}</Th>
          <Th>{columns.health}</Th>
          <Th>{columns.status}</Th>
        </Tr>
      </THead>
      <TBody>
        {airlines.map((airline) => (
          <AirlineRow
            key={airline.id}
            airline={airline}
            now={now}
            switchesLocked={switchesLocked}
            onSwitch={onSwitch}
          />
        ))}
      </TBody>
    </Table>
  );
}
