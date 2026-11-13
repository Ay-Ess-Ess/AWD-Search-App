/** Text for Admin → Team. */
export const adminTeam = {
  title: "Team",
  description:
    "Who can use the tool. Members search and see their own recent searches; admins also manage this panel and see everyone's search history; the owner also manages roles.",

  invite: "Invite person",
  columns: {
    name: "Name",
    email: "Email",
    role: "Role",
    status: "Status",
    joined: "Added",
    actions: "Actions",
  },
  you: "You",
  roleFor: "Role of {name}",
  resetPassword: "Reset password",
  remove: "Remove",
  /** Read out by screen readers, so the buttons of different rows do not all sound the same. */
  resetPasswordFor: "Reset password of {name}",
  removeFor: "Remove {name}",

  inviteDialog: {
    title: "Invite a person",
    description:
      "They get the role you choose and appear as Invited until they sign in for the first time.",
    name: "Name",
    email: "Email",
    role: "Role",
    submit: "Send invitation",
    done: "{email} was invited.",
    exists: "Somebody with this email is already on the team.",
    adminNeedsOwner: "Only the owner can invite an admin.",
  },

  confirmRole: {
    title: "Change the role of {name}?",
    body: "{name} changes from {from} to {to}.",
    confirm: "Change role",
    done: "{name} is now {role}.",
  },

  confirmRemove: {
    title: "Remove {name}?",
    body: "{name} loses access at once. Their searches stay in the search history.",
    confirm: "Remove",
    done: "{name} was removed.",
  },

  confirmReset: {
    title: "Reset the password of {name}?",
    body: "A link to choose a new password is sent to {email}.",
    confirm: "Send reset link",
    done: "A reset link was sent to {email}.",
  },

  /** Why a control is unavailable. */
  reasons: {
    self: "You cannot change your own account here.",
    owner: "The owner cannot be removed.",
    ownerOnly: "Only the owner can do this.",
  },
};
