/** Text for Admin → United accounts: the accounts the live search runs with. */
export const adminAccounts = {
  title: "United accounts",
  description:
    "Each account has its own Chrome window on the search computer. Sign in to it there by hand once; every search then changes the search in that window's tab. A window closes after {hours} hours without searches and stays signed in for the next one. Each search uses the account that searched longest ago; a banned account is skipped and the others keep searching.",

  form: {
    title: "Add an account",
    label: "Name",
    labelPlaceholder: "e.g. Test account 2",
    hint: "Only a name for the team. No password is asked for or stored: you sign in on the search computer.",
    add: "Add account",
    added: "{label} was added. Press “Sign in” and sign in on the search computer.",
  },

  list: "Accounts",
  states: {
    needs_sign_in: "Needs sign-in",
    signing_in: "Waiting for sign-in…",
    ready: "Signed in",
    banned: "Banned",
  },
  hints: {
    needs_sign_in: "Press “Sign in”: its Chrome window opens on the search computer.",
    signing_in:
      "Sign in in the Chrome window on the search computer, including any code United sends. It turns green once United shows flights.",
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
    title: "No United accounts yet",
    body: "Add the accounts the searches should use, then sign in to each one on the search computer.",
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
    action: "Open United accounts",
  },
};
