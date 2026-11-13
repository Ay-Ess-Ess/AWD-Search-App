import { describe, expect, it } from "vitest";

import type { Role, User } from "@/core/types";

import {
  canChangeRoleOf,
  whyCannotRemove,
  whyCannotResetPassword,
  type TeamViewer,
} from "./team-rules";

function person(id: string, role: Role): User {
  return {
    id,
    email: `${id}@example.com`,
    name: id,
    role,
    status: "active",
    createdAt: "2026-01-05T09:00:00.000Z",
  };
}

const owner: TeamViewer = { id: "olivia", mayManageRoles: true };
const admin: TeamViewer = { id: "adam", mayManageRoles: false };

describe("canChangeRoleOf", () => {
  it("lets somebody who manages roles change another person's role", () => {
    expect(canChangeRoleOf(owner, person("mia", "member"))).toBe(true);
    expect(canChangeRoleOf(owner, person("adam", "admin"))).toBe(true);
  });

  it("never lets people change their own role", () => {
    expect(canChangeRoleOf(owner, person("olivia", "owner"))).toBe(false);
  });

  it("does not let an admin change roles", () => {
    expect(canChangeRoleOf(admin, person("mia", "member"))).toBe(false);
  });
});

describe("whyCannotResetPassword", () => {
  it("allows a reset for anybody else", () => {
    expect(whyCannotResetPassword(admin, person("mia", "member"))).toBeNull();
    expect(whyCannotResetPassword(admin, person("olivia", "owner"))).toBeNull();
  });

  it("refuses a reset of the viewer's own password", () => {
    expect(whyCannotResetPassword(admin, person("adam", "admin"))).toBe("self");
  });
});

describe("whyCannotRemove", () => {
  it("lets an admin remove a member", () => {
    expect(whyCannotRemove(admin, person("mia", "member"))).toBeNull();
  });

  it("refuses to remove the viewer's own account", () => {
    expect(whyCannotRemove(admin, person("adam", "admin"))).toBe("self");
    expect(whyCannotRemove(owner, person("olivia", "owner"))).toBe("self");
  });

  it("never removes an owner, not even for another owner", () => {
    expect(whyCannotRemove(owner, person("otto", "owner"))).toBe("owner");
    expect(whyCannotRemove(admin, person("olivia", "owner"))).toBe("owner");
  });

  it("lets only people who manage roles remove an admin", () => {
    expect(whyCannotRemove(admin, person("anna", "admin"))).toBe("ownerOnly");
    expect(whyCannotRemove(owner, person("anna", "admin"))).toBeNull();
  });
});
