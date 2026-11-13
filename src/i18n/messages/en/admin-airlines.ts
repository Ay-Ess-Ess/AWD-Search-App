/** Text for Admin → Airlines. */
export const adminAirlines = {
  title: "Airlines",
  description:
    "Switch an airline on to show its search button, its overlay and its options. Off hides all three; saved options are kept.",

  columns: {
    airline: "Airline",
    connector: "Connector",
    health: "Health",
    status: "Status",
  },
  minVersion: "minimum {version}",
  switchLabel: "{airline}: switched on",
  on: "On",
  off: "Off",
  noConnectorHint: "This airline cannot be switched on until its connector is built.",
  needsDefaultRule:
    "Add a default pricing rule for this airline, or its options will show no cash price.",
  openPricing: "Open Points pricing",
  empty: "No airlines have been added yet.",

  confirmOff: {
    title: "Switch {airline} off?",
    body: "Its search button and overlay disappear for the whole team within a few minutes. Past searches stay in the search history.",
    confirm: "Switch off",
  },
  confirmOn: {
    title: "Switch {airline} on?",
    body: "Its search button appears for the whole team and the overlay works on its site again.",
    confirm: "Switch on",
  },
  switchedOn: "{airline} is on.",
  switchedOff: "{airline} is off.",
};
