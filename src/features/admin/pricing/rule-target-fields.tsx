"use client";

/**
 * The first part of the rule editor, as in the design: the airline chips,
 * the "Applies to" chips (all awards, a cabin, an award label), and then the
 * cabin chips or the award labels.
 */
import { Banner } from "@/components/ui/banner";
import { ChipGroup } from "@/components/ui/chip-group";
import { CABINS, type Airline, type PriceRule, type RuleMatchType } from "@/core/types";
import { useT } from "@/i18n";
import { LabelChipsInput } from "./label-chips-input";
import { LabelledGroup } from "./labelled-group";
import { RULE_MATCH_TYPES, type RuleFieldsProps } from "./rule-form";
import { validationText } from "./rule-words";

/** A chip-shaped value that cannot be changed (the airline of an existing rule). */
function FixedChip({ children }: { children: string }) {
  return (
    <span className="inline-flex min-h-10 items-center rounded-full border border-fg bg-fg px-[13px] text-sm font-semibold text-bg">
      {children}
    </span>
  );
}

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
  const texts = t.adminPricing.editor;

  // A rule never moves to another airline: its history would stop making sense.
  const airlineIsFixed = editedRule !== null;
  // A default rule stays the default, because every airline needs exactly one.
  const targetIsFixed = editedRule !== null && editedRule.match.type === "default";

  const matchTypeLabels: Record<RuleMatchType, string> = {
    default: texts.appliesToDefault,
    promo: texts.appliesToPromo,
    cabin: texts.appliesToCabin,
    label: texts.appliesToLabel,
  };

  function chooseMatchType(value: string) {
    const matchType = RULE_MATCH_TYPES.find((candidate) => candidate === value);
    if (matchType !== undefined) onChange({ matchType });
  }

  function chooseCabin(value: string) {
    const cabin = CABINS.find((candidate) => candidate === value);
    if (cabin !== undefined) onChange({ cabin });
  }

  const airlineError = validationText(t, errors.fields.airlineId);
  const cabinError = validationText(t, errors.fields["match.cabin"]);
  const airlineName = airlines.find((airline) => airline.id === values.airlineId)?.name ?? "";

  return (
    <>
      <LabelledGroup label={texts.airline}>
        {airlineIsFixed ? (
          <FixedChip>{airlineName}</FixedChip>
        ) : (
          <ChipGroup
            label={texts.airline}
            value={values.airlineId}
            onValueChange={(airlineId) => onChange({ airlineId })}
            options={airlines.map((airline) => ({ value: airline.id, label: airline.name }))}
          />
        )}
        {airlineError !== undefined ? (
          <p role="alert" className="text-sm font-semibold text-warning">
            {airlineError}
          </p>
        ) : null}
      </LabelledGroup>

      <LabelledGroup label={texts.appliesTo}>
        {targetIsFixed ? (
          <FixedChip>{matchTypeLabels.default}</FixedChip>
        ) : (
          <ChipGroup
            label={texts.appliesTo}
            value={values.matchType}
            onValueChange={chooseMatchType}
            options={RULE_MATCH_TYPES.map((matchType) => ({
              value: matchType,
              label: matchTypeLabels[matchType],
            }))}
          />
        )}

        {values.matchType === "promo" ? (
          <p className="mt-1 text-sm text-fg-muted">{texts.promoHint}</p>
        ) : null}

        {values.matchType === "cabin" ? (
          <ChipGroup
            label={texts.cabin}
            value={values.cabin}
            onValueChange={chooseCabin}
            options={CABINS.map((cabin) => ({ value: cabin, label: t.common.cabins[cabin] }))}
            className="mt-1"
          />
        ) : null}
        {cabinError !== undefined ? (
          <p role="alert" className="text-sm font-semibold text-warning">
            {cabinError}
          </p>
        ) : null}
      </LabelledGroup>

      {values.matchType === "label" ? (
        <LabelChipsInput
          labels={values.labels}
          pendingLabel={values.pendingLabel}
          error={validationText(t, errors.fields["match.labels"])}
          onChange={onChange}
        />
      ) : null}

      {errors.duplicateTarget ? <Banner tone="danger">{texts.duplicate}</Banner> : null}
    </>
  );
}
