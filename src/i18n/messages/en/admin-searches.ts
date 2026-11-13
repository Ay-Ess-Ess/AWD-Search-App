/** Text for Admin → Search history. */
export const adminSearches = {
  title: "Search history",
  description: "Every search the team has run, newest first. Pick a person to see only theirs.",

  filters: {
    /** The name of the filter box, read out by screen readers. */
    title: "Filters",
    person: "Person",
    everyone: "Everyone",
    airline: "Airline",
    allAirlines: "All airlines",
    route: "Search a route",
    routePlaceholder: "Search a route, e.g. LHR or EWR-LHR",
    dateFrom: "Searched from",
    dateTo: "Searched until",
  },

  /** "5 of 5 searches" */
  count: { one: "{shown} of {count} search", other: "{shown} of {count} searches" },
  showMore: "Show more",
  empty: "Nobody has searched yet.",
  noMatches: "No searches match these filters.",
  /** Shown instead of a name when the airline of a search no longer exists. */
  unknownAirline: "Unknown airline",
};
