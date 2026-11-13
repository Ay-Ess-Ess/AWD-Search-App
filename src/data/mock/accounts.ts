/**
 * The invented people of the demo team and the one password they all share.
 * The sign-in screen lists the active accounts so a visitor can pick a role.
 */
import type { Role, UserStatus } from "@/core/types";

/** Every demo account signs in with this password. */
export const DEMO_PASSWORD = "demo";

export interface SeedPerson {
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  /** How long ago the account was created, in days. */
  createdDaysAgo: number;
}

export const OWNER_EMAIL = "owner@milepost.test";
export const ADMIN_EMAIL = "admin@milepost.test";
export const SAM_EMAIL = "sam@milepost.test";
export const MIRA_EMAIL = "mira@milepost.test";
export const INVITED_EMAIL = "jo@milepost.test";

export const SEED_PEOPLE: readonly SeedPerson[] = [
  { email: OWNER_EMAIL, name: "Alex Morgan", role: "owner", status: "active", createdDaysAgo: 60 },
  {
    email: ADMIN_EMAIL,
    name: "Dana Petrescu",
    role: "admin",
    status: "active",
    createdDaysAgo: 52,
  },
  { email: SAM_EMAIL, name: "Sam Rivera", role: "member", status: "active", createdDaysAgo: 45 },
  { email: MIRA_EMAIL, name: "Mira Chen", role: "member", status: "active", createdDaysAgo: 38 },
  // Jo was invited but has not accepted yet, so Jo cannot sign in.
  { email: INVITED_EMAIL, name: "Jo Park", role: "member", status: "invited", createdDaysAgo: 31 },
];

/** The accounts a visitor can sign in with (invited people are left out). */
export const DEMO_ACCOUNTS: ReadonlyArray<{ email: string; name: string; role: Role }> =
  SEED_PEOPLE.filter((person) => person.status === "active").map((person) => ({
    email: person.email,
    name: person.name,
    role: person.role,
  }));
