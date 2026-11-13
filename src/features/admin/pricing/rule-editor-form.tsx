"use client";

/**
 * The form inside the rule editor drawer. It holds what was typed, checks it
 * when "Save rule" is pressed and hands a valid draft to the drawer.
 *
 * The form is created when the drawer opens and thrown away when it closes,
 * so every opening starts from fresh values.
 */
import { useState, type FormEvent } from "react";
import type { CashPrice } from "@/core/pricing";
import type { Airline, PriceRule, PriceRuleDraft } from "@/core/types";
import { fill, useT, type Messages } from "@/i18n";
import { useNow } from "@/lib/use-now";
import {
  checkRuleForm,
  exampleCashPrice,
  initialRuleFormValues,
  NO_RULE_FORM_ERRORS,
  type RuleFormCheck,
  type RuleFormErrors,
  type RuleFormValues,
} from "./rule-form";
import { RulePriceFields } from "./rule-price-fields";
import { RuleStartFields } from "./rule-start-fields";
import { RuleTargetFields } from "./rule-target-fields";

/** The line under the fields, or null while there is nothing sensible to show. */
function exampleLine(t: Messages, price: CashPrice | null): string | null {
  if (price === null || price.status === "no_rule") return null;
  if (price.status === "hidden") return t.adminPricing.rules.hidesPrice;
  return fill(t.adminPricing.editor.example, { explanation: price.explanation });
}

export function RuleEditorForm({
  formId,
  editedRule,
  rules,
  airlines,
  onValidDraft,
}: {
  /** The drawer's "Save rule" button sits outside this form and submits it through this id. */
  formId: string;
  /** The rule that is edited, or null for a new rule. */
  editedRule: PriceRule | null;
  rules: readonly PriceRule[];
  airlines: readonly Airline[];
  onValidDraft: (draft: PriceRuleDraft) => void;
}) {
  const t = useT();
  const now = useNow();
  const [values, setValues] = useState<RuleFormValues>(() =>
    initialRuleFormValues(editedRule, airlines, rules, now),
  );
  const [errors, setErrors] = useState<RuleFormErrors>(NO_RULE_FORM_ERRORS);
  const [saveWasTried, setSaveWasTried] = useState(false);

  // The rule that is edited must not count as a duplicate of itself.
  const editedLineageId = editedRule === null ? undefined : editedRule.lineageId;

  const example = exampleLine(t, exampleCashPrice(values));

  /**
   * Checks the form against the real clock, not the shared one that ticks
   * every 30 seconds: a start time must still be in the future right now.
   * This only runs in response to a click or a keystroke, never while rendering.
   */
  function check(valuesToCheck: RuleFormValues): RuleFormCheck {
    return checkRuleForm(valuesToCheck, rules, new Date(), editedLineageId);
  }

  function changeValues(changes: Partial<RuleFormValues>) {
    const nextValues = { ...values, ...changes };
    setValues(nextValues);

    // The form stays quiet until the first Save. From then on the messages
    // follow every change, so a message disappears as soon as its field is fixed.
    if (saveWasTried) {
      const result = check(nextValues);
      setErrors(result.ok ? NO_RULE_FORM_ERRORS : result.errors);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveWasTried(true);

    const result = check(values);
    if (result.ok) {
      setErrors(NO_RULE_FORM_ERRORS);
      onValidDraft(result.draft);
    } else {
      setErrors(result.errors);
    }
  }

  return (
    // noValidate: the messages come from our own checks, not from the browser's bubbles.
    <form id={formId} noValidate onSubmit={handleSubmit} className="grid content-start gap-4">
      <RuleTargetFields
        values={values}
        errors={errors}
        onChange={changeValues}
        airlines={airlines}
        editedRule={editedRule}
      />
      <RulePriceFields
        values={values}
        errors={errors}
        onChange={changeValues}
        editedRule={editedRule}
      />
      <RuleStartFields values={values} errors={errors} onChange={changeValues} now={now} />

      {example !== null ? (
        <div className="rounded-field bg-accent px-3.5 py-3 text-on-accent">
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase">
            {t.adminPricing.editor.exampleHeading}
          </div>
          <div className="mt-1 font-mono text-[15px] font-bold break-words tabular-nums">
            {example}
          </div>
        </div>
      ) : null}
    </form>
  );
}
