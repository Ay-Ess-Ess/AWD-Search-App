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
    "Search United's award seats live and see our cash price beside every miles price. View only — nothing is booked here.",

  form: {
    /** The name of the search panel, read out by screen readers. */
    heading: "Trip",
    tripType: "Trip type",
    /** The title above the fields of each flight. */
    legTitles: {
      single: "Flight",
      outbound: "Outbound",
      return: "Return",
      numbered: "Flight {number}",
    },
    /** The label of a return-flight airport, which follows the outbound flight: "From · same as outbound". */
    sameAsOutbound: "{field} · same as outbound",
    /** Shown in such a box while the outbound airport is not chosen yet. */
    notChosenYet: "Not chosen yet",
    addLeg: "Add another flight",
    removeLeg: "Remove",
    removeLegLabel: "Remove {leg}",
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
    /** "Return · Date: The date cannot be in the past." */
    legFieldError: "{leg} · {field}: {message}",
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

  /** Live search: the airline's own award search, run on our search computer. */
  live: {
    /** The visible text of the lime button. */
    search: "Search {airline}",
    searchLabel: "Search {airline} award flights",
    note: "Live miles prices from {airline}, read with a team account.",
    openSite: "Open {airline}'s own site",
    openSiteLabel: "Open {airline}'s own award search (opens in a new tab)",
  },

  /** The results under the form, as in the design's results list. */
  results: {
    heading: "Results",
    /** "United · searched with Test account 1 2 min. ago" */
    searchedWith: "{airline} · searched with {account} {time}",
    stepTitle: "{number} · {leg}",
    stepStates: {
      waiting: "Waiting",
      searching: "Searching…",
      found: { one: "{count} flight", other: "{count} flights" },
      failed: "No results",
    },
    legHead: "{leg}: {from} to {to}",
    loadingTitle: "Reading {airline}…",
    loadingBody:
      "{airline}'s own award search runs on our search computer. This takes up to a minute.",
    waitingBody: "Searched after the flight before it.",
    sort: "Sort",
    sorts: { cash: "Cash value", miles: "Miles", departure: "Departure" },
    show: "Show",
    nonstopOnly: "Nonstop only",
    enoughSeats: "Enough seats",
    cabin: "Cabin",
    allCabins: "All",
    count: "{shown} of {total} flights",
    lowest: "lowest cash value {price}",
    nonstop: "Nonstop",
    stops: { one: "1 stop", other: "{count} stops" },
    via: "via {airports}",
    nextDay: "+{days}",
    partner: "Partner-operated segment",
    seatsLeft: { one: "{count} seat left", other: "{count} seats left" },
    standardAward: "Award",
    miles: "miles",
    plusTaxes: "{unit} + {taxes}",
    perMile: "at {rate} per mile",
    forTravellers: "for {count} travellers",
    noRule: "No cash price set",
    hidden: "No cash price shown",
    noMatchTitle: "No flights match these filters",
    clearFilters: "Clear filters",
    noneTitle: "Nothing found for {date}",
    noneBody: "{airline} showed no award seats on this day.",
    tryAgain: "Try again",
    failures: {
      worker_offline: {
        title: "Live search is not running",
        body: "The search computer is off. An admin can start it; meanwhile open {airline}'s own site.",
      },
      no_account: {
        title: "No {airline} account is ready",
        body: "An admin has to sign in a team account under Admin → United accounts.",
      },
      machine_blocked: {
        title: "{airline} is refusing the search computer",
        body: "Try again later, or open {airline}'s own site meanwhile.",
      },
      sign_in_failed: {
        title: "{airline} did not accept the team account's password",
        body: "An admin has to type the password again under Admin → United accounts.",
      },
      needs_code: {
        title: "{airline} wants a verification code",
        body: "An admin has to type the code {airline} sent under Admin → United accounts, then try again.",
      },
      banned: {
        title: "{airline} blocked the account used for this search",
        body: "That account is no longer used. Try again: the next account will search.",
      },
      timeout: {
        title: "{airline} took too long",
        body: "Try again in a moment.",
      },
      unreadable: {
        title: "{airline} answered, but its results could not be read",
        body: "Tell an admin: the results reader needs an update.",
      },
    },
  },

  /** The flights of a round trip or multi-city trip, each opened on the airline's site in turn. */
  trip: {
    heading: "Your trip on {airline}",
    body: "{airline} shows award prices one flight at a time, so each flight opens in its own tab.",
    /** "1 · Outbound" */
    step: "{number} · {leg}",
    open: "Open",
    opened: "Opened",
    openLabel: "Open {leg}, {route}, on {airline} (opens in a new tab)",
    openedLabel: "{leg}, {route}, opened. Open it again on {airline} (opens in a new tab)",
  },

  recent: {
    heading: "Recent searches",
    empty: "Your searches will appear here.",
    passengers: { one: "{count} traveller", other: "{count} travellers" },
    /** The spoken labels below name the route, because every row has the same controls. */
    useAgainFor: "Fill the form with {route}",
    searchAgain: "Search again",
    searchAgainOn: "Search {route} again on {airline} (opens in a new tab)",
    searchAgainLive: "Search {route} again on {airline}",
    datePassed: "Date passed",
    /** Shown instead of a name when the airline of a search no longer exists. */
    unknownAirline: "Unknown airline",
  },
};
