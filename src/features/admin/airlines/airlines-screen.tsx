"use client";

/**
 * Admin → Airlines: every airline with its connector, the connector's health
 * and the switch that turns the airline on or off for the whole team.
 */
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useAirlines, usePriceRules } from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { LoadError } from "@/features/shell/load-error";
import { useT } from "@/i18n";
import { useNow } from "@/lib/use-now";

import { AirlinesTable } from "./airlines-table";
import { AirlinesTableSkeleton } from "./airlines-table-skeleton";
import { airlinesMissingDefaultRule } from "./default-rule";
import { DefaultRuleWarnings } from "./default-rule-warnings";
import { SwitchAirlineDialog } from "./switch-airline-dialog";
import { useAirlineSwitch } from "./use-airline-switch";

export function AirlinesScreen() {
  const t = useT();
  const now = useNow();
  const airlines = useAirlines();
  const rules = usePriceRules();
  const canManage = useCan("airlines.manage");
  const airlineSwitch = useAirlineSwitch();

  // The warning needs both lists. Until both have arrived nothing is known,
  // and a warning that flashes up and disappears again would only worry people.
  const airlinesToWarnAbout =
    airlines.data !== undefined && rules.data !== undefined
      ? airlinesMissingDefaultRule(airlines.data, rules.data, now)
      : [];

  function renderAirlines() {
    if (airlines.isPending) return <AirlinesTableSkeleton />;

    if (airlines.isError) {
      return (
        <CardBody>
          <LoadError error={airlines.error} onRetry={() => airlines.refetch()} />
        </CardBody>
      );
    }

    if (airlines.data.length === 0) {
      return <CardBody className="text-base text-fg-muted">{t.adminAirlines.empty}</CardBody>;
    }

    return (
      <AirlinesTable
        airlines={airlines.data}
        now={now}
        switchesLocked={!canManage || airlineSwitch.busy}
        onSwitch={airlineSwitch.ask}
      />
    );
  }

  return (
    <>
      <PageHeader title={t.adminAirlines.title} description={t.adminAirlines.description} />

      <DefaultRuleWarnings airlines={airlinesToWarnAbout} />

      {/* The switches work without the pricing rules, so a failed rules request only costs the warnings above. */}
      {rules.isError ? <LoadError error={rules.error} onRetry={() => rules.refetch()} /> : null}

      {/*
        The small padding keeps the grey header row of the table clear of the
        card's rounded corners, and leaves room for the focus outline of the
        table's scroll box.
      */}
      <Card className="p-1">{renderAirlines()}</Card>

      {airlineSwitch.request !== null ? (
        <SwitchAirlineDialog
          request={airlineSwitch.request}
          open={airlineSwitch.dialogOpen}
          busy={airlineSwitch.busy}
          onOpenChange={airlineSwitch.setDialogOpen}
          onConfirm={airlineSwitch.confirm}
        />
      ) : null}
    </>
  );
}
