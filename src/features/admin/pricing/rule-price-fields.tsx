"use client";

/**
 * The second part of the rule editor, as in the design: the rate per mile in
 * a large box (with how it compares to the rate in use now), the taxes
 * switch, and the rounding and currency chips.
 */
import { ChipGroup } from "@/components/ui/chip-group";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatRate, needsSecondConfirmation, rateChangeRatio } from "@/core/pricing";
import { ROUNDING_STEPS, type PriceRule } from "@/core/types";
import { fill, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { parseDecimalInput, RULE_CURRENCIES, type RuleFieldsProps } from "./rule-form";
import { LabelledGroup } from "./labelled-group";
import { roundingText, validationText } from "./rule-words";

const percentFormat = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

export function RulePriceFields({
  values,
  errors,
  onChange,
  editedRule,
}: RuleFieldsProps & { editedRule: PriceRule | null }) {
  const t = useT();
  const texts = t.adminPricing.editor;

  // A rule saved earlier may use a currency that is not offered any more.
  // It stays in the list, so opening the editor never changes it by itself.
  const currencies = RULE_CURRENCIES.includes(values.currency)
    ? RULE_CURRENCIES
    : [...RULE_CURRENCIES, values.currency];

  function chooseRounding(value: string) {
    const rounding = ROUNDING_STEPS.find((step) => String(step) === value);
    if (rounding !== undefined) onChange({ rounding });
  }

  // "Now 0.016 · change +13%" under the rate, while an existing rule is edited.
  let changeText: string | null = null;
  let changeIsLarge = false;
  if (editedRule !== null) {
    const oldRate = editedRule.ratePerMile;
    const newRate = parseDecimalInput(values.rateText);
    const ratio = Number.isNaN(newRate) ? null : rateChangeRatio(oldRate, newRate);
    const rate = formatRate(oldRate);
    if (ratio === null || Number.isNaN(newRate)) {
      changeText = fill(texts.rateNow, { rate });
    } else if (ratio === 0) {
      changeText = fill(texts.rateNoChange, { rate });
    } else {
      changeIsLarge = needsSecondConfirmation(oldRate, newRate);
      const text = fill(texts.rateChange, { rate, change: percentFormat.format(ratio) });
      changeText = changeIsLarge ? fill(texts.rateNeedsConfirm, { text }) : text;
    }
  }

  return (
    <>
      <Field
        label={texts.rate}
        hint={changeText ?? texts.rateHint}
        error={validationText(t, errors.fields.ratePerMile)}
      >
        {(control) => (
          <Input
            {...control}
            // Text, not type="number": a number input refuses "0,018" in many browsers.
            inputMode="decimal"
            autoComplete="off"
            className={cn(
              "min-h-13 font-mono text-[22px] font-bold",
              changeIsLarge && "border-warning",
            )}
            value={values.rateText}
            onChange={(event) => onChange({ rateText: event.target.value })}
          />
        )}
      </Field>

      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="font-extrabold">{texts.addTaxes}</div>
          <div className="text-sm text-fg-muted">{texts.addTaxesHint}</div>
        </div>
        <Switch
          size="lg"
          checked={values.addTaxes}
          onCheckedChange={(addTaxes) => onChange({ addTaxes })}
          label={texts.addTaxes}
        />
      </div>

      <LabelledGroup label={texts.rounding}>
        <ChipGroup
          label={texts.rounding}
          value={String(values.rounding)}
          onValueChange={chooseRounding}
          options={ROUNDING_STEPS.map((step) => ({
            value: String(step),
            label: roundingText(t, step),
          }))}
        />
      </LabelledGroup>

      <LabelledGroup label={texts.currency}>
        <ChipGroup
          label={texts.currency}
          value={values.currency}
          onValueChange={(currency) => onChange({ currency })}
          options={currencies.map((currency) => ({ value: currency, label: currency }))}
        />
      </LabelledGroup>
    </>
  );
}
