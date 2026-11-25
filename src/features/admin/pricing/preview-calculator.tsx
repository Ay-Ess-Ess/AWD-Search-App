"use client";

/**
 * The "Preview calculator" card, as in the design: pick an airline and a
 * cabin, type an award label, miles and taxes, and see the cash price in the
 * lime box as you type, with the rule that produced it. Nothing is saved.
 */
import { useState } from "react";
import { ChipGroup } from "@/components/ui/chip-group";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
  const texts = t.adminPricing.preview;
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
    <section className="grid min-w-0 flex-[1.2_1_360px] gap-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="section-title">{texts.heading}</h2>

      <ChipGroup
        label={texts.airline}
        size="sm"
        value={values.airlineId}
        onValueChange={(airlineId) => changeValues({ airlineId })}
        options={airlines.map((airline) => ({ value: airline.id, label: airline.name }))}
      />
      <ChipGroup
        label={texts.cabin}
        size="sm"
        value={values.cabin}
        onValueChange={chooseCabin}
        options={CABINS.map((cabin) => ({ value: cabin, label: t.common.cabins[cabin] }))}
      />

      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">{texts.promo}</div>
          <div className="text-sm text-fg-muted">{texts.promoHint}</div>
        </div>
        <Switch
          checked={values.isPromo}
          onCheckedChange={(isPromo) => changeValues({ isPromo })}
          label={texts.promo}
        />
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-2">
        <Field label={texts.awardLabel}>
          {(control) => (
            <Input
              {...control}
              autoComplete="off"
              placeholder={texts.awardLabelPlaceholder}
              value={values.awardLabel}
              onChange={(event) => changeValues({ awardLabel: event.target.value })}
            />
          )}
        </Field>
        <Field label={texts.miles} error={errorFor(values.milesText, errors.miles)}>
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              autoComplete="off"
              className="font-mono font-bold"
              value={values.milesText}
              onChange={(event) => changeValues({ milesText: event.target.value })}
            />
          )}
        </Field>
        <Field label={texts.taxes} error={errorFor(values.taxesText, errors.taxes)}>
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              autoComplete="off"
              className="font-mono font-bold"
              value={values.taxesText}
              onChange={(event) => changeValues({ taxesText: event.target.value })}
            />
          )}
        </Field>
        <Field label={texts.passengers} error={errorFor(values.passengersText, errors.passengers)}>
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              autoComplete="off"
              className="font-mono font-bold"
              value={values.passengersText}
              onChange={(event) => changeValues({ passengersText: event.target.value })}
            />
          )}
        </Field>
      </div>

      <PreviewResultView result={result} airlines={airlines} />
    </section>
  );
}
