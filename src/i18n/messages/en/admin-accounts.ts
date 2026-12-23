/** Text for Admin → Accounts: the airline accounts the live search runs with. */
export const adminAccounts = {
  title: "Accounts",
  description:
    "Add the airline accounts the searches use, one per airline you fly. Airlines with live search (United today) sign in on the search computer and run the search there; for other airlines the account is kept for when its connector is built. Each account keeps a browser window on the search computer; it stays signed in and closes on its own after a while without a search.",

  form: {
    add: "Add account",
  },

  /** The compact inline control that sets how long an idle browser window stays open. */
  idle: {
    label: "Close idle windows after",
    unit: "min",
    hint: "A browser window with no searches closes after this long. It stays signed in and opens again on the next search.",
    save: "Save",
    saved: "Idle windows now close after {minutes} minutes.",
    invalid: "Enter a whole number of minutes, from 1 to 1440.",
  },

  /** The compact inline control that sets how many windows may search at once. */
  concurrency: {
    label: "Search up to",
    unit: "windows at once",
    hint: "How many account windows may run a search at the same time, across all airlines. Each window still runs one search at a time, so the real limit is this or the number of signed-in accounts, whichever is smaller.",
    save: "Save",
    saved: "Searches now run up to {max} windows at once.",
    invalid: "Enter a whole number from {min} to {max}.",
  },

  /** How many searches a single account may run at once, each in its own tab. */
  perAccount: {
    label: "Each account runs up to",
    unit: "searches at once",
    hint: "How many searches one account may run at the same time, each in its own tab of that account's window (they share the one sign-in). Above 1 lets a round trip search both legs together on one account. Searches still spread across different accounts first; an extra tab opens only when none is free. Higher values are faster but more detectable and heavier on the search computer.",
    save: "Save",
    saved: "Each account now runs up to {max} searches at once.",
    invalid: "Enter a whole number from {min} to {max}.",
  },

  /** The header above each airline's accounts in the list. */
  airlineGroup: "{airline}",
  /** Shown on an airline that has no live search yet. */
  noLiveSearch:
    "Live search for {airline} isn't available yet. The account and its sign-in are kept for when it is.",

  addDialog: {
    title: "Add an account",
    body: "Pick the airline, give the account a name, and enter its sign-in. For United the worker signs in for you; this turns green once United shows flights, and if United asks for a one-time code you enter it here.",
    airlineLabel: "Airline",
    nameLabel: "Name",
    namePlaceholder: "e.g. Test account 2",
    nameRequired: "Enter a name for the account.",
    emailLabel: "Airline email or member number",
    emailPlaceholder: "you@example.com",
    emailRequired: "Enter the airline email or member number.",
    passwordLabel: "Password",
    passwordRequired: "Enter the password.",
    submit: "Log in & save account",
    submitStore: "Save account",
    working: "Signing in… the account's Chrome window is opening on the search computer.",
    ready: "Signed in. This account is ready to search.",
    stored: "Account saved. {airline} has no live search yet, so it is kept for when it does.",
    done: "Done",
    failedTitle: "Could not sign in",
    failed:
      "The worker could not sign this account in. Check the email and password, then try again.",
    machineBlocked: "United is refusing the search computer right now, so no account can sign in.",
    editDetails: "Edit details",
    tryAgain: "Try again",
  },

  code: {
    enter: "Enter code",
    enterFor: "Enter the code sent for {label}",
    title: "Enter the code for {label}",
    body: "{airline} sent a one-time code to this account's email or phone. Enter it and the worker finishes signing in.",
    label: "Verification code",
    placeholder: "123456",
    required: "Enter the code the airline sent.",
    submit: "Submit code",
  },

  list: "Accounts",
  states: {
    needs_sign_in: "Needs sign-in",
    signing_in: "Signing in…",
    awaiting_code: "Enter the code",
    ready: "Signed in",
    banned: "Banned",
  },
  hints: {
    needs_sign_in:
      "Press “Sign in”. With a saved sign-in the worker signs in by itself; otherwise its Chrome window opens on the search computer for you.",
    signing_in:
      "Signing in on the search computer. If United asks for a code, you enter it here. It turns green once United shows flights.",
    awaiting_code:
      "United sent a one-time code. Press “Enter code” and type it in; the worker finishes signing in.",
  },
  /** The badge that shows whether the account's browser window is open right now. */
  window: {
    open: "Browser open",
    closed: "Browser closed",
    /** Appended after the open badge, e.g. "Browser open · closes in 59 min". */
    closesIn: "closes {time}",
    /** The hint shown under a closed browser. */
    opensOnSearch: "Opens again with the next search",
  },
  banReasons: {
    locked: "United locked this account.",
    robot_check: "United asked this account to prove it is a person.",
  },
  bannedAt: "Banned {time}",
  unitedSaid: "United said: “{message}”",
  searchesToday: { one: "{count} search today", other: "{count} searches today" },
  lastSearch: "last search {time}",
  neverSearched: "no searches yet",

  signIn: "Sign in",
  signInFor: "Sign in to {label} on the search computer",
  signInOpened: "{label}'s window is open on the search computer. Sign in there.",
  closeWindow: "Close window",
  closeWindowFor: "Close the window of {label}",
  windowClosedDone: "{label}'s window was closed. It stays signed in.",
  clearBan: "Clear ban",
  clearBanFor: "Clear the ban of {label}",
  removeFor: "Remove {label}",

  credentials: {
    on: "Auto sign-in · {email}",
    off: "No saved sign-in; press “Sign in” to sign in by hand.",
    add: "Add sign-in",
    edit: "Edit sign-in",
    addFor: "Add a saved sign-in for {label}",
    editFor: "Edit the saved sign-in for {label}",
    title: "Auto sign-in for {label}",
    body: "Save the United email and password for this account. The worker types them into United’s sign-in box so nobody signs in by hand. The password is encrypted before it is stored and is never shown again. United may still ask for a one-time code, which someone enters in the window.",
    emailLabel: "United email or MileagePlus number",
    emailPlaceholder: "you@example.com",
    passwordLabel: "Password",
    passwordHint: "Saving replaces the stored password. To change only the email, type the password again.",
    save: "Save sign-in",
    saved: "Saved the sign-in for {label}.",
    remove: "Remove saved sign-in",
    removed: "Removed the saved sign-in for {label}.",
    emailRequired: "Enter the United email or MileagePlus number.",
    passwordRequired: "Enter the password.",
  },

  confirmClear: {
    title: "Use {label} again?",
    body: "Only after you checked the account on united.com. It needs a new sign-in. If United still takes it for a robot, it will ban it again.",
    confirm: "Clear ban",
    done: "{label} can be signed in again.",
  },
  confirmRemove: {
    title: "Remove {label}?",
    body: "Its window closes and its browser profile (the United session) is deleted from the search computer. The United account itself is not touched.",
    confirm: "Remove",
    done: "{label} was removed.",
  },

  empty: {
    title: "No accounts yet",
    body: "Add the airline accounts the searches should use — for United the worker signs each one in for you.",
  },
  offline: {
    title: "The search computer is not running",
    body: "Members cannot search until it runs. Start it on the search computer with:",
    command: "npm run worker",
  },
  machineBlocked: {
    title: "United is refusing the search computer",
    body: "United last refused it {time}, whatever the account. Searches keep trying; this clears as soon as one gets through.",
  },

  /** The red card on the dashboard. */
  alert: {
    one: "United banned {accounts}",
    other: "United banned {count} accounts: {accounts}",
    body: "These accounts are no longer used; the others keep searching.",
    machine: "United is refusing the search computer",
    machineBody: "No account can search from it right now.",
    offline: "The search computer is not running",
    offlineBody: "Members cannot search until someone starts it.",
    codeOne: "{accounts} needs its one-time code",
    codeOther: "{count} accounts need a one-time code: {accounts}",
    codeBody: "United sent the code it asked for. Enter it to finish signing in.",
    action: "Open accounts",
  },
};
