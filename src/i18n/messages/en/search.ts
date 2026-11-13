/** Text for the Search page. */
export const search = {
  /** The page title in the browser tab. */
  title: "Search",

  /** The large headline. The second part is highlighted in lime, as in the design. */
  hero: {
    before: "Every miles price,",
    highlight: "in dollars.",
  },
  description:
    "Open an airline's own award search with your trip filled in. Our cash price appears beside each miles price there. View only — nothing is booked here.",

  form: {
    /** The name of the search panel, read out by screen readers. */
    heading: "Trip",
    flightTitle: "One-way flight",
    from: "From",
    to: "To",
    airportPlaceholder: "City or airport",
    matchingAirports: "Matching airports",
    airportCount: { one: "{count} result", other: "{count} results" },
    noAirports: "No airport found",
    noAirportsHint: "Try a city name or a three-letter code.",
    loadingAirports: "Loading airports…",
    tagSelected: "Selected",
    tagDestination: "Your destination",
    tagOrigin: "Your origin",
    swap: "Swap airports",
    date: "Date",
    datePlaceholder: "Choose a day",
    cabin: "Cabin",
    passengers: "Travellers",
    fewerPassengers: "Fewer travellers",
    morePassengers: "More travellers",
    /** "From: Choose an airport from the list." */
    fieldError: "{field}: {message}",
  },

  airlines: {
    /** The visible text of the button. */
    searchOn: "Search on {airline}",
    /** The full spoken label of the button. */
    openOn: "Search on {airline} (opens in a new tab)",
    noneTitle: "No airline is switched on",
    noneBody: "An admin can switch airlines on in the admin panel.",
    noneAction: "Open Airlines",
  },

  recent: {
    heading: "Recent searches",
    empty: "Your searches will appear here.",
    oneWay: "One way",
    passengers: { one: "{count} traveller", other: "{count} travellers" },
    /** The spoken labels below name the route, because every row has the same controls. */
    useAgainFor: "Fill the form with {route}",
    searchAgain: "Search again",
    searchAgainOn: "Search {route} again on {airline} (opens in a new tab)",
    datePassed: "Date passed",
    /** Shown instead of a name when the airline of a search no longer exists. */
    unknownAirline: "Unknown airline",
  },
};
