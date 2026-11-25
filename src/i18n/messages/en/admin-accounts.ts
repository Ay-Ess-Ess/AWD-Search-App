/** Text for Admin → Accounts: the airline accounts the live search runs with. */
export const adminAccounts = {
  title: "Accounts",
  description:
    "Add the airline accounts the searches use, one per airline you fly. Airlines with live search (United today) sign in on the search computer and run the search there; for other airlines the account is kept for when its connector is built. An account's window closes after {hours} hours without searches and stays signed in for the next one.",

  form: {
    add: "Add account",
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
    enterFor: "Enter the code United sent for {label}",
    title: "Enter the code for {label}",
    body: "United sent a one-time code to this account's email or phone. Enter it and the worker finishes signing in.",
    label: "Verification code",
    placeholder: "123456",
    required: "Enter the code United sent.",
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
  windowOpen: "window open, closes {time} without searches",
  windowClosed: "window closed; it opens again with the next search",
  banReasons: {
    locked: "United locked this account.",
    robot_check: "United asked this account to prove it is a person.",
  },
  bannedAt: "Banned {time}",
  unitedSaid: "United said: “{message}”",
  searchesToday: "{count} of {limit} searches today",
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
    signIn: "Nobody is signed in to United",
    signInBody:
      "Members cannot search until someone signs in to an account on the search computer.",
    action: "Open accounts",
  },
};
