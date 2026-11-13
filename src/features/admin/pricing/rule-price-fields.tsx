"use client";

/**
 * The second part of the rule editor: what a mile is worth, whether taxes
 * are added, and how the cash price is rounded and in which currency.
 */
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ROUNDING_STEPS } from "@/core/types";
import { useT } from "@/i18n";
import { RULE_CURRENCIES, type RuleFieldsProps } from "./rule-form";
import { roundingText, validationText } from "./rule-words";

export function RulePriceFields({ values, errors, onChange }: RuleFieldsProps) {
  const t = useT();

  // A rule saved earlier may use a currency that is not offered any more.
  // It stays in the list, so opening the editor never changes it by itself.
  const currencies = RULE_CURRENCIES.includes(values.currency)
    ? RULE_CURRENCIES
    : [...RULE_CURRENCIES, values.currency];

  function chooseRounding(value: string) {
    const rounding = ROUNDING_STEPS.find((step) => String(step) === value);
    if (rounding !== undefined) onChange({ rounding });
  }

  return (
    <>
      <Field
        label={t.adminPricing.editor.rate}
        hint={t.adminPricing.editor.rateHint}
        error={validationText(t, errors.fields.ratePerMile)}
      >
        {(control) => (
          <Input
            {...control}
            // Text, not type="number": a number input refuses "0,018" in many browsers.
            inputMode="decimal"
            autoComplete="off"
            className="tabular-nums"
            value={values.rateText}
            onChange={(event) => onChange({ rateText: event.target.value })}
          />
        )}
      </Field>

      <Checkbox
        checked={values.addTaxes}
        onCheckedChange={(addTaxes) => onChange({ addTaxes })}
        label={t.adminPricing.editor.addTaxes}
      />

      <div className="grid grid-cols-2 gap-3">
        <Field
          label={t.adminPricing.editor.rounding}
          error={validationText(t, errors.fields.rounding)}
        >
          {(control) => (
            <Select
              {...control}
              value={String(values.rounding)}
              onValueChange={chooseRounding}
              options={ROUNDING_STEPS.map((step) => ({
                value: String(step),
                label: roundingText(t, step),
              }))}
            />
          )}
        </Field>

        <Field
          label={t.adminPricing.editor.currency}
          error={validationText(t, errors.fields.currency)}
        >
          {(control) => (
            <Select
              {...control}
              value={values.currency}
              onValueChange={(currency) => onChange({ currency })}
              options={currencies.map((currency) => ({ value: currency, label: currency }))}
            />
          )}
        </Field>
      </div>
    </>
  );
}
