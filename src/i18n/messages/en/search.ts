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
    /** The sub-line of a city's "all airports" row (NYC, LON …). */
    allAirports: "All airports",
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
    /** The note when every live airline will be searched at once. */
    noteAll: "Live miles prices from every airline, read with team accounts.",
    openSite: "Open {airline}'s own site",
    openSiteLabel: "Open {airline}'s own award search (opens in a new tab)",
    /** The selector that chooses which airlines a live search covers. */
    scope: {
      /** Names the selector for screen readers. */
      label: "Airlines to search",
      /** The chip (and button) that searches every airline with live search. */
      all: "All airlines",
      /** The selector summary when some, but not all, airlines are ticked. */
      some: "{count} airlines",
      /** The button on a row that searches only that airline. */
      only: "Only",
      /** The spoken label of that button. */
      onlyFor: "Search {airline} only",
      /** The visible text of the lime button when "all" is chosen. */
      searchAll: "Search all airlines",
      /** The full spoken label of that button. */
      searchAllLabel: "Search award flights on every airline",
    },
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
    /** Names the stops chip group for screen readers. */
    stopsFilter: "Stops",
    /** The stops chip that keeps every option, whatever its stops. */
    anyStops: "Any stops",
    /** The stops chips that cap the stops, e.g. "1 stop or fewer", "2 stops or fewer". */
    maxStops: { one: "1 stop or fewer", other: "{count} stops or fewer" },
    enoughSeats: "Enough seats",
    promoOnly: "Promo only",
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
        body: "An admin has to sign in to a team account on the search computer (Admin → United accounts).",
      },
      machine_blocked: {
        title: "{airline} is refusing the search computer",
        body: "Try again later, or open {airline}'s own site meanwhile.",
      },
      signed_out: {
        title: "{airline} signed the team account out",
        body: "An admin has to sign in to it again on the search computer. Try again: another account may be signed in.",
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

    /** The airline, total-time and connection-time filters above the results. */
    filters: {
      airline: "Airline",
      /** Clears the airline filter / the summary when every airline is kept. */
      airlineAll: "All",
      /** The shortcut that narrows to one airline. */
      airlineOnly: "Only",
      /** The trigger summary when some but not all airlines are kept. */
      airlineSome: "{count} of {total}",
      /** The total-time slider label. */
      duration: "Total time",
      /** The connection-time (layover) slider label. */
      layover: "Connection",
      /** A time such as "6h 30m" on the sliders. */
      hm: "{h}h {m}m",
      /** A whole-hour time such as "6h". */
      hOnly: "{h}h",
    },

    /** A flight with a "members pay" promo price, shown beside the standard one. */
    promo: {
      /** The label for the promo (member) price. */
      badge: "Promo",
      /** The label for the standard price. */
      standard: "Standard",
      /** The savings tag on the main price when the promo is the cheaper one, e.g. "Save 10%". */
      save: "Save {percent}%",
      /** The second price shown for comparison, e.g. "Promo 80,000 · $1,440.00". */
      altLine: "{label} {miles} · {cash}",
    },

    /** The itinerary a flight opens inline on click, read segment by segment and copied to Sabre. */
    itinerary: {
      /** The button that copies the Sabre segment lines. */
      copy: "Copy for Sabre",
      copied: "Copied",
      /** The layover between two segments, e.g. "2:05 in FCO". */
      connection: "{time} in {airport}",
      /** The total journey time in the footer. */
      total: "Total {time}",
      /** Shown when an older saved option has no segment detail. */
      noSegments: "No segment detail for this flight.",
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
