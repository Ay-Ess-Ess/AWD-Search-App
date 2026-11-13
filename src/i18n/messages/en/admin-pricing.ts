/** Text for Admin → Points pricing. */
export const adminPricing = {
  title: "Points pricing",
  description:
    "The cash value of one mile, per airline. The most specific rule wins: an award label, then a cabin, then the airline's default.",

  /** A rule in a few words: "United · Label contains Saver". */
  ruleName: "{airline} · {target}",
  /** Shown when a rule points at an airline that is no longer in the list. */
  unknownAirline: "Unknown airline",

  rules: {
    heading: "Rules",
    add: "Add rule",
    empty: "No pricing rules yet. Add a default rule for each airline.",
    columns: {
      airline: "Airline",
      appliesTo: "Applies to",
      rate: "Rate per mile",
      taxes: "Taxes",
      rounding: "Rounding",
      currency: "Currency",
      effectiveFrom: "Effective from",
      actions: "Actions",
    },
    taxesAdded: "Added",
    taxesNotAdded: "Not added",
    scheduled: "Starts {date}",
    hidesPrice: "Hides the cash price",
    edit: "Edit rule",
    remove: "Remove rule",
    defaultCannotBeRemoved:
      "The default rule cannot be removed. Set its rate to zero to hide cash prices.",
  },

  editor: {
    addTitle: "Add rule",
    editTitle: "Edit rule",
    description:
      "Saving creates a new version. Earlier versions stay in the history and can be restored.",
    airline: "Airline",
    appliesTo: "Applies to",
    appliesToDefault: "All awards",
    appliesToCabin: "A cabin",
    appliesToLabel: "An award label",
    cabin: "Cabin",
    labels: "Award labels",
    labelsHint:
      "Matches when the label on the airline's page contains this text, ignoring capitals. Press Enter to add another.",
    labelsPlaceholder: "Saver",
    addLabel: "Add label",
    removeLabel: "Remove label {label}",
    labelsAdded: "Labels added",
    rate: "Rate per mile",
    rateHint: "For example 0.016. A rate of zero hides the cash price.",
    addTaxes: "Add the airline's taxes and fees to the cash price",
    rounding: "Rounding",
    currency: "Currency",
    startsHeading: "Starts",
    startsNow: "Now",
    startsLater: "At a date and time",
    startsAt: "Start date and time",
    startsAtPast: "Choose a moment in the future, or pick Now.",
    example: "Example: {explanation}",
    save: "Save rule",
    duplicate: "This airline already has a rule for the same target. Edit that rule instead.",
    saved: "Pricing rule saved.",
    removed: "Pricing rule removed.",
  },

  confirmLargeChange: {
    title: "Large rate change",
    body: "The rate changes from {from} to {to} ({change}). Every cash price that uses this rule changes at once.",
    bodyToZero:
      "The rate changes from {from} to zero. Cash prices that use this rule will be hidden.",
    bodyFromZero: "The rate changes from zero to {to}. Cash prices that were hidden will be shown.",
    confirm: "Change the rate",
  },

  confirmRemove: {
    title: "Remove this rule?",
    body: "Options it priced will fall back to the next matching rule. You can undo this from the history.",
    confirm: "Remove rule",
  },

  preview: {
    heading: "Preview calculator",
    description: "Try an option and see the cash price and the rule that applies.",
    airline: "Airline",
    cabin: "Cabin",
    awardLabel: "Award label",
    awardLabelPlaceholder: "As printed by the airline, for example Saver Award",
    miles: "Miles",
    taxes: "Taxes",
    passengers: "Passengers",
    result: "Cash price",
    ruleUsed: "Rule used",
    calculation: "Calculation",
    /** The rule behind the price: "United · Label contains Saver · 0.018 per mile". */
    ruleUsedText: "{rule} · {rate}",
    noRule: "No rule applies to this airline.",
    hidden: "The matching rule has a rate of zero, so no cash price is shown.",
    invalid: "Enter miles and taxes to see a price.",
  },

  history: {
    heading: "History",
    empty: "No changes yet.",
    columns: {
      when: "When",
      who: "Who",
      rule: "Rule",
      change: "Change",
      oldValue: "Old value",
      newValue: "New value",
      actions: "Actions",
    },
    created: "Added",
    updated: "Changed",
    removed: "Removed",
    undo: "Undo",
    undoLabel: "Undo the latest change to {rule}",
    undone: "The change was undone.",
    confirmUndoTitle: "Undo this change?",
    /** Three versions of the question: what undo does depends on what the latest change was. */
    confirmUndoBody:
      "The rule goes back to how it was before this change. A change that was planned for a later date is not brought back.",
    confirmUndoBodyRestore:
      "The rule comes back as it was when it was removed. A change that was planned for a later date is not brought back.",
    confirmUndoBodyRemove: "This change added the rule, so undoing it removes the rule.",
    /** One version of a rule in a few words. */
    summary: "{rate} per mile · {taxes} · {rounding} · {currency}",
    summaryTaxesAdded: "taxes added",
    summaryTaxesNotAdded: "taxes not added",
    /** Read out in place of the dash in an empty "Old value" or "New value" cell. */
    noValue: "No value",
  },
};
