/** Text for Admin → Search history. */
export const adminSearches = {
  title: "Search history",
  description:
    "Every search the team has run, newest first. Pick a person to see only their searches.",

  filters: {
    /** The name of the filter box, read out by screen readers. */
    title: "Filters",
    person: "Person",
    everyone: "Everyone",
    /** One choice of the Person filter: "Sam Rivera (12)". */
    personWithCount: "{name} ({count})",
    airline: "Airline",
    allAirlines: "All airlines",
    route: "Route",
    routePlaceholder: "Airport code, e.g. LHR",
    dateFrom: "Searched from",
    dateTo: "Searched to",
    clear: "Clear filters",
  },

  columns: {
    when: "Searched",
    who: "Who",
    route: "Route",
    date: "Flight date",
    cabin: "Cabin",
    passengers: "Passengers",
    airline: "Airline",
  },

  count: { one: "{count} search", other: "{count} searches" },
  showMore: "Show more",
  empty: "Nobody has searched yet.",
  noMatches: "No searches match these filters.",
  /** Shown instead of a name when the airline of a search no longer exists. */
  unknownAirline: "Unknown airline",
};
