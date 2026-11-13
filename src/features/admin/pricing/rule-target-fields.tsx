"use client";

/**
 * The first part of the rule editor: which airline the rule belongs to and
 * which of its awards it applies to (all, one cabin, or some award labels).
 */
import { Banner } from "@/components/ui/banner";
import { Field } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { CABINS, type Airline, type PriceRule, type RuleMatchType } from "@/core/types";
import { useT } from "@/i18n";
import { LabelChipsInput } from "./label-chips-input";
import { LabelledGroup } from "./labelled-group";
import { RULE_MATCH_TYPES, type RuleFieldsProps } from "./rule-form";
import { validationText } from "./rule-words";

export function RuleTargetFields({
  values,
  errors,
  onChange,
  airlines,
  editedRule,
}: RuleFieldsProps & {
  airlines: readonly Airline[];
  /** The rule that is edited, or null for a new rule. */
  editedRule: PriceRule | null;
}) {
  const t = useT();

  // A rule never moves to another airline: its history would stop making sense.
  const airlineIsFixed = editedRule !== null;
  // A default rule stays the default, because every airline needs exactly one.
  const targetIsFixed = editedRule !== null && editedRule.match.type === "default";

  const matchTypeLabels: Record<RuleMatchType, string> = {
    default: t.adminPricing.editor.appliesToDefault,
    cabin: t.adminPricing.editor.appliesToCabin,
    label: t.adminPricing.editor.appliesToLabel,
  };

  function chooseMatchType(value: string) {
    const matchType = RULE_MATCH_TYPES.find((candidate) => candidate === value);
    if (matchType !== undefined) onChange({ matchType });
  }

  function chooseCabin(value: string) {
    const cabin = CABINS.find((candidate) => candidate === value);
    if (cabin !== undefined) onChange({ cabin });
  }

  return (
    <>
      <Field
        label={t.adminPricing.editor.airline}
        error={validationText(t, errors.fields.airlineId)}
      >
        {(control) => (
          <Select
            {...control}
            value={values.airlineId}
            onValueChange={(airlineId) => onChange({ airlineId })}
            disabled={airlineIsFixed}
            options={airlines.map((airline) => ({ value: airline.id, label: airline.name }))}
          />
        )}
      </Field>

      <LabelledGroup label={t.adminPricing.editor.appliesTo}>
        {targetIsFixed ? (
          <p className="text-base text-fg">{matchTypeLabels.default}</p>
        ) : (
          <SegmentedControl
            label={t.adminPricing.editor.appliesTo}
            value={values.matchType}
            onValueChange={chooseMatchType}
            options={RULE_MATCH_TYPES.map((matchType) => ({
              value: matchType,
              label: matchTypeLabels[matchType],
            }))}
            className="max-w-full"
          />
        )}
      </LabelledGroup>

      {values.matchType === "cabin" ? (
        <Field
          label={t.adminPricing.editor.cabin}
          error={validationText(t, errors.fields["match.cabin"])}
        >
          {(control) => (
            <Select
              {...control}
              value={values.cabin}
              onValueChange={chooseCabin}
              options={CABINS.map((cabin) => ({ value: cabin, label: t.common.cabins[cabin] }))}
            />
          )}
        </Field>
      ) : null}

      {values.matchType === "label" ? (
        <LabelChipsInput
          labels={values.labels}
          pendingLabel={values.pendingLabel}
          error={validationText(t, errors.fields["match.labels"])}
          onChange={onChange}
        />
      ) : null}

      {errors.duplicateTarget ? (
        <Banner tone="danger">{t.adminPricing.editor.duplicate}</Banner>
      ) : null}
    </>
  );
}
