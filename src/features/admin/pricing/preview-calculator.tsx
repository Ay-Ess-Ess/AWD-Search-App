"use client";

/**
 * The "Preview calculator" card: type an option and see, as you type, the
 * cash price it would get and the rule that produced it. Nothing is saved.
 */
import { useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CABINS, type Airline, type PriceRule } from "@/core/types";
import type { ValidationMessageKey } from "@/core/validation";
import { useT } from "@/i18n";
import { computePreview, initialPreviewValues, type PreviewValues } from "./preview-price";
import { PreviewResultView } from "./preview-result";
import { validationText } from "./rule-words";

export function PreviewCalculator({
  rules,
  airlines,
  now,
}: {
  /** Every version of every rule; pricing picks the one that applies now. */
  rules: readonly PriceRule[];
  airlines: readonly Airline[];
  now: Date;
}) {
  const t = useT();
  const [values, setValues] = useState<PreviewValues>(() => initialPreviewValues(airlines));

  const result = computePreview(values, rules, now);
  const errors: Record<string, ValidationMessageKey> =
    result.status === "invalid" ? result.errors : {};

  function changeValues(changes: Partial<PreviewValues>) {
    setValues((current) => ({ ...current, ...changes }));
  }

  function chooseCabin(value: string) {
    const cabin = CABINS.find((candidate) => candidate === value);
    if (cabin !== undefined) changeValues({ cabin });
  }

  /**
   * An empty field is not a mistake yet: the result below already asks for
   * the missing numbers. A message appears only for text that cannot be used.
   */
  function errorFor(typedText: string, key: ValidationMessageKey | undefined): string | undefined {
    return typedText.trim() === "" ? undefined : validationText(t, key);
  }

  return (
    <Card>
      <CardHeader
        title={t.adminPricing.preview.heading}
        description={t.adminPricing.preview.description}
      />
      <CardBody className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Field label={t.adminPricing.preview.airline}>
            {(control) => (
              <Select
                {...control}
                value={values.airlineId}
                onValueChange={(airlineId) => changeValues({ airlineId })}
                options={airlines.map((airline) => ({ value: airline.id, label: airline.name }))}
              />
            )}
          </Field>

          <Field label={t.adminPricing.preview.cabin}>
            {(control) => (
              <Select
                {...control}
                value={values.cabin}
                onValueChange={chooseCabin}
                options={CABINS.map((cabin) => ({ value: cabin, label: t.common.cabins[cabin] }))}
              />
            )}
          </Field>

          <Field label={t.adminPricing.preview.awardLabel}>
            {(control) => (
              <Input
                {...control}
                autoComplete="off"
                placeholder={t.adminPricing.preview.awardLabelPlaceholder}
                value={values.awardLabel}
                onChange={(event) => changeValues({ awardLabel: event.target.value })}
              />
            )}
          </Field>

          <Field
            label={t.adminPricing.preview.miles}
            error={errorFor(values.milesText, errors.miles)}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="numeric"
                autoComplete="off"
                className="text-right tabular-nums"
                value={values.milesText}
                onChange={(event) => changeValues({ milesText: event.target.value })}
              />
            )}
          </Field>

          <Field
            label={t.adminPricing.preview.taxes}
            error={errorFor(values.taxesText, errors.taxes)}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="decimal"
                autoComplete="off"
                className="text-right tabular-nums"
                value={values.taxesText}
                onChange={(event) => changeValues({ taxesText: event.target.value })}
              />
            )}
          </Field>

          <Field
            label={t.adminPricing.preview.passengers}
            error={errorFor(values.passengersText, errors.passengers)}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="numeric"
                autoComplete="off"
                className="text-right tabular-nums"
                value={values.passengersText}
                onChange={(event) => changeValues({ passengersText: event.target.value })}
              />
            )}
          </Field>
        </div>

        <PreviewResultView result={result} airlines={airlines} />
      </CardBody>
    </Card>
  );
}
