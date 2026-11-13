/** Text for Admin → Audit log. */
export const adminAudit = {
  title: "Audit log",
  description: "Every switch, rate and setting change, with who and when.",

  filters: {
    /** The name of the area chips, read out by screen readers. */
    area: "Area",
    all: "All",
    search: "Search changes or people",
  },

  /** The area chips and the tag on each row. */
  areas: {
    pricing: "Pricing",
    airlines: "Airlines",
    team: "Team",
    settings: "Settings",
  },

  exportCsv: "Export CSV",
  exported: {
    one: "Audit log exported as CSV ({count} row).",
    other: "Audit log exported as CSV ({count} rows).",
  },
  /** The column titles of the exported file. */
  csv: {
    when: "When",
    who: "Who",
    area: "Area",
    action: "Action",
    target: "What",
    oldValue: "Old value",
    newValue: "New value",
  },

  /** "7 of 7 changes" */
  count: { one: "{shown} of {count} change", other: "{shown} of {count} changes" },
  showMore: "Show more",
  empty: "Nothing has been changed yet.",
  noMatches: "No changes match this filter.",
};
