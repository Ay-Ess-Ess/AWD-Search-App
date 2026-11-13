"use client";

/**
 * The last part of the rule editor: whether the rule applies from now on, or
 * from a date and time in the future.
 */
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useT } from "@/i18n";
import { LabelledGroup } from "./labelled-group";
import { toDateTimeLocalValue, type RuleFieldsProps } from "./rule-form";

export function RuleStartFields({
  values,
  errors,
  onChange,
  now,
}: RuleFieldsProps & { now: Date }) {
  const t = useT();

  function chooseStartsMode(value: string) {
    if (value === "now" || value === "later") onChange({ startsMode: value });
  }

  return (
    <>
      <LabelledGroup label={t.adminPricing.editor.startsHeading}>
        <SegmentedControl
          label={t.adminPricing.editor.startsHeading}
          value={values.startsMode}
          onValueChange={chooseStartsMode}
          options={[
            { value: "now", label: t.adminPricing.editor.startsNow },
            { value: "later", label: t.adminPricing.editor.startsLater },
          ]}
          className="max-w-full"
        />
      </LabelledGroup>

      {values.startsMode === "later" ? (
        <Field
          label={t.adminPricing.editor.startsAt}
          error={errors.startsAtInPast ? t.adminPricing.editor.startsAtPast : undefined}
        >
          {(control) => (
            <Input
              {...control}
              type="datetime-local"
              // Greys out past days in the browser's date picker. The check on
              // Save is what really counts, because the text can still be typed.
              min={toDateTimeLocalValue(now)}
              value={values.startsAtLocal}
              onChange={(event) => onChange({ startsAtLocal: event.target.value })}
            />
          )}
        </Field>
      ) : null}
    </>
  );
}
