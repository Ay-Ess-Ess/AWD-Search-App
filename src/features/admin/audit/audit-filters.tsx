"use client";

/**
 * The filter row above the audit log, as in the design: one chip per area
 * of the admin panel and a round search box.
 */
import { ChipGroup } from "@/components/ui/chip-group";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n";

import { AUDIT_AREAS, type AuditFilters } from "./audit-filter";

/** The value of the "All" chip: no real area is called "". */
const ALL = "";

export function AuditFilterRow({
  filters,
  onChange,
}: {
  filters: AuditFilters;
  onChange: (filters: AuditFilters) => void;
}) {
  const t = useT();
  const texts = t.adminAudit.filters;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ChipGroup
        label={texts.area}
        size="sm"
        value={filters.area ?? ALL}
        onValueChange={(value) =>
          onChange({ ...filters, area: AUDIT_AREAS.find((area) => area === value) ?? null })
        }
        options={[
          { value: ALL, label: texts.all },
          ...AUDIT_AREAS.map((area) => ({ value: area, label: t.adminAudit.areas[area] })),
        ]}
      />
      <Input
        type="search"
        shape="pill"
        aria-label={texts.search}
        placeholder={texts.search}
        className="min-w-0 flex-[1_1_200px]"
        value={filters.search}
        onChange={(event) => onChange({ ...filters, search: event.target.value })}
      />
    </div>
  );
}
