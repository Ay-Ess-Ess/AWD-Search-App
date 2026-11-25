/** Text for Admin → Points pricing. */
export const adminPricing = {
  title: "Points pricing",
  description:
    "Cash price = miles × rate + taxes. Promo awards (a lower member price) use the promo rate on the member miles; otherwise the most specific rule wins: award label, then cabin, then the airline default.",

  /** A rule in a few words: "United · Label contains Saver". */
  ruleName: "{airline} · {target}",
  /** Shown when a rule points at an airline that is no longer in the list. */
  unknownAirline: "Unknown airline",

  rules: {
    heading: "Rules",
    add: "New rule",
    empty: "No pricing rules yet. Add a default rule for each airline.",
    columns: {
      airline: "Airline",
      appliesTo: "Applies to",
      rate: "Rate / mile",
      taxes: "Taxes",
      rounding: "Rounding",
      since: "Since",
    },
    taxesAdded: "Taxes added",
    taxesNotAdded: "No taxes",
    scheduled: "Starts {date}",
    hidesPrice: "Hides the cash price",
    edit: "Edit",
    /** The spoken label of a rule row: "Edit rule: United · Label contains Saver". */
    editLabel: "Edit rule: {rule}",
    defaultCannotBeRemoved:
      "The default rule cannot be removed. Set its rate to zero to hide cash prices.",
  },

  editor: {
    addTitle: "New rule",
    editTitle: "Edit rule",
    airline: "Airline",
    appliesTo: "Applies to",
    appliesToDefault: "All awards",
    appliesToPromo: "Promo awards",
    appliesToCabin: "A cabin",
    appliesToLabel: "An award label",
    /** Shown under the "Applies to" chips when "Promo awards" is chosen. */
    promoHint:
      "Any award with a lower member price. Promo awards use this rate on the member miles, ahead of any cabin, label or default rule.",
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
    /** Under the rate while an existing rule is edited. */
    rateNow: "Now {rate}",
    rateNoChange: "Now {rate} · no change",
    rateChange: "Now {rate} · change {change}",
    rateNeedsConfirm: "{text} — needs a second confirmation",
    addTaxes: "Add taxes to the cash price",
    addTaxesHint: "Off shows miles × rate only.",
    rounding: "Rounding",
    currency: "Currency",
    startsHeading: "Starts",
    startsNow: "Now",
    startsLater: "At a date and time",
    startsAt: "Start date and time",
    startsAtPast: "Choose a moment in the future, or pick Now.",
    exampleHeading: "Example",
    example: "{explanation}",
    save: "Save rule",
    remove: "Delete rule",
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
    airline: "Airline",
    cabin: "Cabin",
    awardLabel: "Award label",
    awardLabelPlaceholder: "e.g. Saver",
    /** The "this is a promo award" toggle and its hint in the preview calculator. */
    promo: "Promo award",
    promoHint: "A lower member price is offered.",
    miles: "Miles",
    taxes: "Taxes",
    passengers: "Travellers",
    result: "Cash price",
    ruleUsed: "Rule applied:",
    calculation: "Calculation",
    /** The rule behind the price: "United · Label contains Saver · 0.018 per mile". */
    ruleUsedText: "{rule} · {rate}",
    noRule: "No rule applies to this airline.",
    hidden: "The matching rule has a rate of zero, so no cash price is shown.",
    invalid: "Enter miles and taxes to see a price.",
  },

  history: {
    heading: "Change history",
    empty: "No changes yet.",
    /** In place of a rate before a rule existed, and after it was removed. */
    newRule: "new rule",
    deleted: "deleted",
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
