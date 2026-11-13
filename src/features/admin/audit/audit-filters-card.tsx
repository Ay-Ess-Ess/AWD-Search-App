"use client";

/**
 * The filter box above the audit log: action, person, free-text search and
 * a date range, plus the button that clears them all.
 */
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { AUDIT_ACTIONS } from "@/core/types";
import { useT } from "@/i18n";

import { NO_FILTERS, type AuditFilters, type AuditPerson } from "./audit-filter";

/** The value of the "All actions" and "Everyone" options: no real action or person is called "". */
const NO_CHOICE = "";

export function AuditFiltersCard({
  filters,
  people,
  onChange,
}: {
  filters: AuditFilters;
  /** Everybody who appears in the log: the choices of the "Person" filter. */
  people: readonly AuditPerson[];
  onChange: (filters: AuditFilters) => void;
}) {
  const t = useT();
  const texts = t.adminAudit.filters;

  const actionOptions: SelectOption[] = [
    { value: NO_CHOICE, label: texts.allActions },
    ...AUDIT_ACTIONS.map((action) => ({ value: action, label: t.common.auditActions[action] })),
  ];

  const personOptions: SelectOption[] = [
    { value: NO_CHOICE, label: texts.everyone },
    ...people.map((person) => ({
      value: person.userId,
      // Somebody who has left the team is no longer in the team list.
      label: person.name ?? t.common.unknownPerson,
    })),
  ];

  function handleActionPicked(value: string) {
    // The select hands back plain text; this finds the action it stands for.
    // "All actions" is not in the list, so it becomes null: no filter.
    const action = AUDIT_ACTIONS.find((candidate) => candidate === value) ?? null;
    onChange({ ...filters, action });
  }

  function handlePersonPicked(value: string) {
    onChange({ ...filters, userId: value === NO_CHOICE ? null : value });
  }

  return (
    <Card aria-label={texts.title}>
      {/* On a phone every filter takes a full row; on wider screens they share one or two rows. */}
      <CardBody className="flex flex-wrap items-end gap-3">
        <Field label={texts.action} className="w-full sm:w-52">
          {(control) => (
            <Select
              {...control}
              value={filters.action ?? NO_CHOICE}
              onValueChange={handleActionPicked}
              options={actionOptions}
            />
          )}
        </Field>

        <Field label={texts.person} className="w-full sm:w-44">
          {(control) => (
            <Select
              {...control}
              value={filters.userId ?? NO_CHOICE}
              onValueChange={handlePersonPicked}
              options={personOptions}
            />
          )}
        </Field>

        <Field label={texts.search} className="w-full sm:min-w-56 sm:flex-1">
          {(control) => (
            <Input
              {...control}
              type="search"
              placeholder={texts.searchPlaceholder}
              leading={<Search className="size-4" aria-hidden="true" />}
              value={filters.search}
              onChange={(event) => onChange({ ...filters, search: event.target.value })}
            />
          )}
        </Field>

        <Field label={texts.dateFrom} className="w-full sm:w-40">
          {(control) => (
            <Input
              {...control}
              type="date"
              value={filters.dateFrom}
              onChange={(event) => onChange({ ...filters, dateFrom: event.target.value })}
            />
          )}
        </Field>

        <Field label={texts.dateTo} className="w-full sm:w-40">
          {(control) => (
            <Input
              {...control}
              type="date"
              value={filters.dateTo}
              onChange={(event) => onChange({ ...filters, dateTo: event.target.value })}
            />
          )}
        </Field>

        <Button onClick={() => onChange(NO_FILTERS)}>{texts.clear}</Button>
      </CardBody>
    </Card>
  );
}
