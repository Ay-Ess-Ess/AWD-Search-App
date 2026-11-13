/** Text shared by every screen: the product name, navigation, common words and errors. */
export const common = {
  /** The product name. Change it here and it changes everywhere. */
  appName: "Milepost",
  appDescription:
    "A private tool to view airline award flights and what each option is worth in cash at our own price per mile.",

  nav: {
    search: "Search",
    skipToContent: "Skip to content",
  },

  /** The admin panel at /manage. */
  manage: {
    /** Printed after the product name in the admin top bar: "Milepost Admin". */
    suffix: "Admin",
    toSearch: "Search site",
  },

  adminNav: {
    label: "Admin sections",
    dashboard: "Dashboard",
    searches: "Search history",
    airlines: "Airlines",
    pricing: "Points pricing",
    team: "Team",
    extension: "Extension",
    audit: "Audit log",
    accounts: "United accounts",
  },

  adminAccess: {
    title: "Admins only",
    body: "Your role does not include the admin panel.",
    action: "Back to Search",
  },

  /** Shown when no session could be started. */
  session: {
    title: "Could not open your session",
    body: "Reload the page. If this keeps happening, reset the demo data.",
    reload: "Reload",
  },

  theme: {
    label: "Theme",
    system: "System",
    light: "Light",
    dark: "Dark",
    switchTo: { light: "Switch to the light theme", dark: "Switch to the dark theme" },
  },

  cabins: {
    economy: "Economy",
    premium_economy: "Premium Economy",
    business: "Business",
    first: "First",
  },

  /** The keys are the `TripType` values. */
  tripTypes: {
    one_way: "One way",
    round_trip: "Round trip",
    multi_city: "Multi-city",
  },

  /** How a trip's days are written in lists (recent searches, search history). */
  trip: {
    /** A round trip: "Thu 10 Dec – Thu 17 Dec". */
    dateRange: "{from} – {to}",
    /** A multi-city trip: "3 flights from Thu 10 Dec". */
    flightsFrom: { one: "{count} flight from {date}", other: "{count} flights from {date}" },
  },

  roles: {
    owner: "Owner",
    admin: "Admin",
    member: "Member",
  },

  actions: {
    save: "Save",
    saveChanges: "Save changes",
    cancel: "Cancel",
    close: "Close",
    confirm: "Confirm",
    edit: "Edit",
    remove: "Remove",
    undo: "Undo",
    retry: "Try again",
    back: "Back",
    copy: "Copy",
    copied: "Copied",
    add: "Add",
    reset: "Reset",
    discard: "Discard changes",
  },

  states: {
    loading: "Loading…",
    saving: "Saving…",
    saved: "Saved",
    none: "None",
    yes: "Yes",
    no: "No",
    on: "On",
    off: "Off",
    never: "Never",
    unsavedChanges: "You have unsaved changes.",
    now: "now",
  },

  /** Shown when a data request fails. The keys are the `AppErrorCode` values. */
  errors: {
    unauthenticated: "Your session has ended. Sign in again.",
    forbidden: "Your role does not allow this.",
    invalid_credentials: "The email or password is not correct.",
    not_found: "This item no longer exists.",
    conflict: "This clashes with something that already exists.",
    invalid_input: "Some of the values are not valid.",
    unknown: "Something went wrong. Try again.",
    loadFailed: "This could not be loaded.",
    pageTitle: "Something went wrong",
    pageBody:
      "The page hit an unexpected error. Try again; if it keeps happening, reload the page.",
  },

  /** Messages for form checks. The keys are the codes used by `src/core/validation.ts`. */
  validation: {
    required: "This is required.",
    email: "Enter a valid email address.",
    airport: "Choose an airport from the list.",
    sameAirport: "From and To must be different airports.",
    date: "Enter a valid date.",
    datePast: "The date cannot be in the past.",
    dateOrder: "This flight cannot leave before the flight before it.",
    returnRoute: "The return flight must fly back between the same airports.",
    legs: "This trip has the wrong number of flights.",
    passengers: "Passengers must be between 1 and 9.",
    password: "Use 10 to 72 characters.",
    rate: "Enter a rate of zero or more, for example 0.016.",
    rateTooHigh: "A rate above 1 per mile is not allowed.",
    rateDecimals: "Use at most six decimals.",
    labels: "Add at least one award label.",
    retentionDays: "Enter a number of days between 1 and 365.",
    version: "Use a version like 1.2.0.",
    url: "Enter a valid address that starts with https://.",
    tooLong: "This is too long.",
    miles: "Enter a whole number of miles, zero or more.",
    taxes: "Enter an amount of zero or more.",
  },

  /** What happened, for each kind of audit-log entry. The keys are the `AuditAction` values. */
  auditActions: {
    "airline.enabled": "Switched airline on",
    "airline.disabled": "Switched airline off",
    "rule.created": "Added pricing rule",
    "rule.updated": "Changed pricing rule",
    "rule.removed": "Removed pricing rule",
    "rule.undone": "Undid pricing change",
    "settings.updated": "Changed setting",
    "options.cleared": "Cleared saved options",
    "team.invited": "Invited person",
    "team.removed": "Removed person",
    "team.role_changed": "Changed role",
    "team.password_reset": "Reset password",
  },

  userStatus: {
    active: "Active",
    invited: "Invited",
  },

  /** Shown where a person or airline was deleted after the fact. */
  unknownPerson: "Former member",

  notFound: {
    title: "Page not found",
    body: "This address does not exist.",
    action: "Go to Search",
  },

  footer: {
    private: "Private tool. Do not share outside the team.",
  },

  demo: {
    badge: "Demo data",
    explanation:
      "This site runs on demo data stored in this browser. Nothing is read from an airline yet.",
    controls: "Demo controls",
    role: "View as",
    extension: "Extension state",
    extensionStates: {
      ready: "Ready",
      signed_out: "Signed out",
      outdated: "Outdated",
      not_installed: "Not installed",
    },
    reset: "Reset demo data",
    resetDone: "Demo data was reset.",
  },
};
