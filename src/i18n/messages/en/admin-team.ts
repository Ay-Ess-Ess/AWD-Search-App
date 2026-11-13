/** Text for Admin → Team. */
export const adminTeam = {
  title: "Team",
  description:
    "Owners and admins can open this panel and see everyone's searches. Members can only search.",

  you: "You",
  roleFor: "Role of {name}",
  resetPassword: "Reset password",
  remove: "Remove",
  /** Read out by screen readers, so the buttons of different rows do not all sound the same. */
  resetPasswordFor: "Reset password of {name}",
  removeFor: "Remove {name}",

  invite: {
    /** The name of the invite box, read out by screen readers. */
    title: "Invite a person",
    name: "Name",
    namePlaceholder: "Full name",
    email: "Invite by email",
    emailPlaceholder: "name@company.com",
    role: "Role",
    submit: "Invite",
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
    body: "{name} gets a new starting password, which you give to them. Their current password stops working.",
    confirm: "Reset password",
    done: "The password of {name} was reset.",
  },

  /** Why a control is unavailable. */
  reasons: {
    self: "You cannot change your own account here.",
    owner: "The owner cannot be removed.",
    ownerOnly: "Only the owner can do this.",
  },
};
