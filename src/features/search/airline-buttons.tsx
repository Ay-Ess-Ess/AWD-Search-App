"use client";

/**
 * Block B of the Search page: one button per airline whose award search can
 * be opened, plus the state of the browser extension.
 */
import { CircleAlert } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { SearchQuery } from "@/core/types";
import { useAirlines } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { ExtensionNotice } from "@/features/shared/extension-notice";
import { LoadError } from "@/features/shell/load-error";
import { fill, useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";
import { AirlineSearchLink } from "./airline-search-link";
import { searchableAirlines, type SearchableAirline } from "./searchable-airlines";

export interface AirlineButtonsProps {
  /** The trip from the form, or null while the form is not valid. */
  query: SearchQuery | null;
  /** True once the person has clicked an airline with an incomplete trip. */
  showFixFormNote: boolean;
  /** Called when an airline is clicked while the trip is incomplete. */
  onIncomplete: () => void;
}

export function AirlineButtons({ query, showFixFormNote, onIncomplete }: AirlineButtonsProps) {
  const t = useT();
  const airlines = useAirlines();

  function renderAirlines() {
    if (airlines.data !== undefined) {
      return (
        <AirlineButtonList
          searchable={searchableAirlines(airlines.data)}
          query={query}
          showFixFormNote={showFixFormNote}
          onIncomplete={onIncomplete}
        />
      );
    }
    if (airlines.isError) {
      return <LoadError error={airlines.error} onRetry={() => airlines.refetch()} />;
    }
    // Still loading: a block the size of one airline button.
    return <Skeleton className="h-8 w-28" />;
  }

  return (
    <Card>
      <CardHeader title={t.search.airlines.heading} />
      <CardBody className="space-y-3">
        {renderAirlines()}
        <ExtensionNotice showWhenReady />
      </CardBody>
    </Card>
  );
}

function AirlineButtonList({
  searchable,
  query,
  showFixFormNote,
  onIncomplete,
}: AirlineButtonsProps & { searchable: readonly SearchableAirline[] }) {
  const t = useT();
  const canManageAirlines = useCan("airlines.manage");

  if (searchable.length === 0) {
    return (
      <EmptyState
        title={t.search.airlines.noneTitle}
        description={t.search.airlines.noneBody}
        action={
          canManageAirlines ? (
            <ButtonLink href={ROUTES.manageAirlines}>{t.search.airlines.noneAction}</ButtonLink>
          ) : undefined
        }
      />
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {searchable.map((entry) => (
          <AirlineSearchLink
            key={entry.airline.id}
            searchable={entry}
            query={query}
            label={fill(t.search.airlines.openOn, { airline: entry.airline.name })}
            variant="primary"
            onIncomplete={onIncomplete}
          >
            {entry.airline.name}
          </AirlineSearchLink>
        ))}
      </div>

      {showFixFormNote && query === null ? (
        // The icon says "problem" too, so the meaning does not hang on the red colour.
        <p className="flex items-center gap-1.5 text-sm text-danger">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {t.search.airlines.fixForm}
        </p>
      ) : null}

      <p className="text-sm text-fg-muted">{t.search.airlines.hint}</p>
    </>
  );
}
