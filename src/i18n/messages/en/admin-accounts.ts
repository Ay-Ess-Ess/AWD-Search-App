/** Text for Admin → United accounts: the accounts the live search runs with. */
export const adminAccounts = {
  title: "United accounts",
  description:
    "Searches run in Chrome on the search computer, signed in to these accounts. The computer signs in by itself with the saved password. Each search uses the account that searched longest ago; a banned account is skipped and the others keep searching.",

  form: {
    addTitle: "Add an account",
    changeTitle: "Change the password of {label}",
    label: "Name",
    labelPlaceholder: "e.g. Test account 2",
    memberId: "MileagePlus number or email",
    memberIdPlaceholder: "AB123456",
    password: "Password",
    hint: "The password is kept encrypted on the search computer only. It is never shown again, not even here.",
    add: "Add account",
    save: "Save and sign in",
    cancel: "Cancel",
    added: "{label} was added. The search computer is signing in to it.",
    changed: "Saved. The search computer is signing in to {label} again.",
  },

  list: "Accounts",
  states: {
    ready: "Ready",
    signing_in: "Signing in…",
    needs_code: "Needs a code",
    needs_password: "Needs password",
    banned: "Banned",
  },
  hints: {
    signing_in: "The search computer is signing in to United with the saved password.",
    needs_code:
      "United sent a verification code to the account's phone or email. Type it here within 10 minutes.",
    needs_password: "Type the number and password again; United did not accept them.",
  },
  banReasons: {
    locked: "United locked this account.",
    robot_check: "United asked this account to prove it is a person.",
  },
  bannedAt: "Banned {time}",
  unitedSaid: "United said: “{message}”",
  searchesToday: "{count} of {limit} searches today",
  lastSearch: "last search {time}",
  neverSearched: "no searches yet",

  code: {
    label: "Code from United for {label}",
    placeholder: "Code",
    submit: "Send code",
    done: "Code sent to United for {label}.",
  },

  signInNow: "Sign in now",
  signInNowFor: "Sign in {label} now",
  signInStarted: "The search computer is signing in to {label}.",
  changePassword: "Change password",
  changePasswordFor: "Change the password of {label}",
  clearBan: "Clear ban",
  clearBanFor: "Clear the ban of {label}",
  removeFor: "Remove {label}",

  confirmClear: {
    title: "Use {label} again?",
    body: "Only after you checked the account on united.com. If United still takes it for a robot, it will ban it again.",
    confirm: "Clear ban",
    done: "{label} can search again.",
  },
  confirmRemove: {
    title: "Remove {label}?",
    body: "The account, its saved password and its browser session are deleted from the search computer. The United account itself is not touched.",
    confirm: "Remove",
    done: "{label} was removed.",
  },

  empty: {
    title: "No United accounts yet",
    body: "Add the accounts the searches should use, with their number and password.",
  },
  offline: {
    title: "The search computer is not running",
    body: "Members cannot search until it runs. Start it on the computer that runs the website with:",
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
    code: "United is waiting for a code",
    codeBody: "Type the code United sent for {accounts}.",
    action: "Open United accounts",
  },
};
