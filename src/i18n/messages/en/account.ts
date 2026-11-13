/** Text for signing in, the account menu and starting passwords. */
export const account = {
  signIn: {
    title: "Sign in",
    description: "Use the email and the password your admin gave you.",
    email: "Email",
    password: "Password",
    submit: "Sign in",
  },

  menu: {
    /** The spoken label of the round button in the top bar. */
    label: "Account: {name}",
    title: "Your account",
    changePassword: "Change password",
    newPassword: "New password",
    repeatPassword: "Repeat the new password",
    mismatch: "The two passwords are not the same.",
    save: "Save new password",
    saved: "Your password was changed.",
    signOut: "Sign out",
  },

  /** Shown to an admin once, after adding a person or resetting their password. */
  startingPassword: {
    title: "Starting password for {name}",
    body: "Give {name} this password. They sign in with {email}, then choose their own password in the account menu (top right).",
    onlyNow: "It is shown only now. If it gets lost, reset the password again.",
    copy: "Copy password",
    copied: "Password copied.",
    done: "Done",
  },
};
