/**
 * Signing in and out of the demo. There are no real passwords: every active
 * demo account uses the same one.
 */
import { AppError } from "@/core/errors";
import { newPasswordSchema } from "@/core/validation";
import type { AuthPort } from "../ports";
import { signedInUser } from "./access";
import { DEMO_PASSWORD } from "./accounts";
import type { MockStore } from "./store";

export function createAuthPort(store: MockStore): AuthPort {
  return {
    getSession: () =>
      store.readPublic((call) => {
        const user = signedInUser(call.state);
        return user === null ? null : { user };
      }),

    signIn: (email, password) =>
      store.changePublic((call) => {
        const wantedEmail = email.trim().toLowerCase();
        const user = call.state.users.find(
          (candidate) => candidate.email.toLowerCase() === wantedEmail,
        );
        // One answer for every failure, so the screen cannot be used to find
        // out which emails are on the team. Invited people have not chosen a
        // password yet, so they cannot sign in either.
        if (user === undefined || user.status !== "active" || password !== DEMO_PASSWORD) {
          throw new AppError("invalid_credentials");
        }
        call.state.session = { userId: user.id };
        return { user };
      }),

    signOut: () =>
      store.change("workspace.use", (call) => {
        call.state.session = null;
      }),

    // Demo accounts all share one password, so a new one is checked and then forgotten.
    changePassword: (newPassword) =>
      store.read("workspace.use", () => {
        if (!newPasswordSchema.safeParse(newPassword).success) throw new AppError("invalid_input");
      }),
  };
}
