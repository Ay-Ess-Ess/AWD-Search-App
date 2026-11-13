/** Text for the Admin dashboard. */
export const adminDashboard = {
  title: "Dashboard",

  alert: {
    /** "Delta connector cannot read prices" / "Delta, United connectors cannot read prices". */
    one: "{airlines} connector cannot read prices",
    other: "{airlines} connectors cannot read prices",
    body: "Our cash prices are missing on its award pages until the connector works again.",
    action: "Open Airlines",
  },

  stats: {
    searchesToday: "Searches today",
    searchesTodaySub: { one: "{count} this week", other: "{count} this week" },
    airlinesOn: "Airlines on",
    /** "1 of 1" */
    airlinesOnValue: "{on} of {total}",
    allHealthy: "all connectors healthy",
    needAttention: { one: "{count} needs attention", other: "{count} need attention" },
    pricingRules: "Pricing rules",
    overrides: {
      one: "{count} overrides the defaults",
      other: "{count} override the defaults",
    },
    teamMembers: "Team members",
    invited: { one: "{count} invited", other: "{count} invited" },
    noneInvited: "no open invitations",
  },

  health: {
    heading: "Connector health",
    empty: "No airlines have been added yet.",
  },

  changes: {
    heading: "Latest changes",
    empty: "No changes yet.",
    viewAll: "Open audit log",
  },
};
