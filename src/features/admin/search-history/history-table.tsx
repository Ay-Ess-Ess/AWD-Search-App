"use client";

/** The table of the search history: one row per search, in the order it is given. */
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatDateTime, formatFlightDate, formatRoute } from "@/core/format";
import type { Id, Search } from "@/core/types";
import { useT } from "@/i18n";

export function HistoryTable({
  searches,
  namesByUserId,
  airlineNamesById,
}: {
  searches: readonly Search[];
  /** The names of the people on the team today, by user id. */
  namesByUserId: ReadonlyMap<Id, string>;
  airlineNamesById: ReadonlyMap<Id, string>;
}) {
  const t = useT();
  const columns = t.adminSearches.columns;

  return (
    // The minimum width keeps the columns readable on a phone: the table then
    // scrolls sideways inside its own box.
    <Table caption={t.adminSearches.title} className="min-w-200">
      <THead>
        <Tr>
          <Th>{columns.when}</Th>
          <Th>{columns.who}</Th>
          <Th>{columns.route}</Th>
          <Th>{columns.date}</Th>
          <Th>{columns.cabin}</Th>
          <Th className="text-right">{columns.passengers}</Th>
          <Th>{columns.airline}</Th>
        </Tr>
      </THead>
      <TBody>
        {searches.map((search) => (
          <Tr key={search.id}>
            <Td className="whitespace-nowrap tabular-nums text-fg-muted">
              <time dateTime={search.createdAt}>{formatDateTime(search.createdAt)}</time>
            </Td>
            {/* Somebody who has left the team is no longer in the team list. */}
            <Td>{namesByUserId.get(search.userId) ?? t.common.unknownPerson}</Td>
            <Td className="whitespace-nowrap font-medium">
              {formatRoute(search.origin, search.destination)}
            </Td>
            <Td className="whitespace-nowrap tabular-nums">
              <time dateTime={search.date}>{formatFlightDate(search.date)}</time>
            </Td>
            <Td>{t.common.cabins[search.cabin]}</Td>
            <Td className="text-right tabular-nums">{search.passengers}</Td>
            <Td>{airlineNamesById.get(search.airlineId) ?? t.adminSearches.unknownAirline}</Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
