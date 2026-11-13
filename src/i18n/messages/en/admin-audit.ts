/** Text for Admin → Audit log. */
export const adminAudit = {
  title: "Audit log",
  description: "Every change made in the admin panel: who, what, when, and the old and new value.",

  filters: {
    /** The name of the filter box, read out by screen readers. */
    title: "Filters",
    action: "Action",
    allActions: "All actions",
    person: "Person",
    everyone: "Everyone",
    search: "Search",
    searchPlaceholder: "Airline, rule, email, value…",
    dateFrom: "From",
    dateTo: "To",
    clear: "Clear filters",
  },

  columns: {
    when: "When",
    who: "Who",
    action: "Action",
    target: "What",
    oldValue: "Old value",
    newValue: "New value",
  },

  count: { one: "{count} entry", other: "{count} entries" },
  showMore: "Show more",
  /** Printed in the "Old value" and "New value" columns when an entry has no such value. */
  noValue: "—",
  empty: "Nothing has been changed yet.",
  noMatches: "No entries match these filters.",
};
