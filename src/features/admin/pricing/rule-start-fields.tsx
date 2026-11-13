"use client";

/**
 * The last part of the rule editor: whether the rule applies from now on, or
 * from a date and time in the future (chosen in the design's date picker and
 * a list of times).
 */
import { ChipGroup } from "@/components/ui/chip-group";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field } from "@/components/ui/field";
import { toIsoDate } from "@/core/format";
import { useT } from "@/i18n";
import { LabelledGroup } from "./labelled-group";
import type { RuleFieldsProps } from "./rule-form";

export function RuleStartFields({
  values,
  errors,
  onChange,
  now,
}: RuleFieldsProps & { now: Date }) {
  const t = useT();
  const texts = t.adminPricing.editor;

  function chooseStartsMode(value: string) {
    if (value === "now" || value === "later") onChange({ startsMode: value });
  }

  return (
    <>
      <LabelledGroup label={texts.startsHeading}>
        <ChipGroup
          label={texts.startsHeading}
          value={values.startsMode}
          onValueChange={chooseStartsMode}
          options={[
            { value: "now", label: texts.startsNow },
            { value: "later", label: texts.startsLater },
          ]}
        />
      </LabelledGroup>

      {values.startsMode === "later" ? (
        <Field
          label={texts.startsAt}
          error={errors.startsAtInPast ? texts.startsAtPast : undefined}
        >
          {(control) => (
            <DateTimePicker
              {...control}
              // Days before today are greyed out. The check on Save is what
              // really counts, because a time earlier today can still be chosen.
              minDay={toIsoDate(now)}
              value={values.startsAtLocal}
              onValueChange={(startsAtLocal) => onChange({ startsAtLocal })}
            />
          )}
        </Field>
      ) : null}
    </>
  );
}
