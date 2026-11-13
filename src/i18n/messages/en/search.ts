/** Text for the Search page. */
export const search = {
  title: "Search",
  description:
    "Enter a route and a date, then open the airline's own award search. Our cash price appears beside each miles price there.",

  form: {
    heading: "Trip",
    from: "From",
    to: "To",
    airportPlaceholder: "City or airport code",
    noAirports: "No airport matches that.",
    loadingAirports: "Loading airports…",
    swap: "Swap From and To",
    date: "Date",
    cabin: "Cabin",
    passengers: "Passengers",
    oneWayNote: "Searches are one-way.",
  },

  airlines: {
    heading: "Open the award search",
    /** The link text is the airline's name; this is its full spoken label. */
    openOn: "Search on {airline} (opens in a new tab)",
    hint: "The airline's site opens in a new tab with your trip filled in. Sign in there with your own account to see prices in miles.",
    fixForm: "Complete the trip details first.",
    noneTitle: "No airline is switched on",
    noneBody: "An admin can switch airlines on in the admin panel.",
    noneAction: "Open Airlines",
  },

  recent: {
    heading: "Your recent searches",
    empty: "Your searches will appear here.",
    passengers: { one: "{count} passenger", other: "{count} passengers" },
    /** The spoken labels below name the route, because every row has the same controls. */
    useAgain: "Fill the form",
    useAgainFor: "Fill the form with {route}",
    searchAgain: "Search again",
    searchAgainOn: "Search {route} again on {airline} (opens in a new tab)",
    /** Shown instead of a name when the airline of a search no longer exists. */
    unknownAirline: "Unknown airline",
  },
};
