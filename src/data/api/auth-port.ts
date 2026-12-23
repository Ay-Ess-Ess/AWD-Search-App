/**
 * Signing in with Supabase Auth. Supabase checks the email and password;
 * the website's server then says whether that person is on the team
 * (/api/session). Somebody with an account but no place on the team is
 * signed out again at once.
 */
import { SESSION_PATH } from "@/core/api-protocol";
import { AppError } from "@/core/errors";
import { API_BASE_URL } from "@/lib/env";
import type { Session } from "@/core/types";
import { newPasswordSchema } from "@/core/validation";
import type { AuthPort } from "../ports";
import { readAnswer } from "./rpc-client";
import { authToken, browserAuth } from "./supabase-browser";

async function getSession(): Promise<Session | null> {
  const token = await authToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${SESSION_PATH}`, {
      cache: "no-store",
      headers: token === null ? undefined : { authorization: `Bearer ${token}` },
    });
  } catch {
    throw new AppError("unknown");
  }
  return (await readAnswer(response)) as Session | null;
}

export function createApiAuthPort(): AuthPort {
  return {
    getSession,

    signIn: async (email, password) => {
      const { error } = await browserAuth().signInWithPassword({ email: email.trim(), password });
      if (error !== null) {
        throw new AppError(
          error.code === "invalid_credentials" ? "invalid_credentials" : "unknown",
        );
      }
      const session = await getSession();
      if (session === null) {
        // A Supabase account that is not (or no longer) on the team.
        await browserAuth().signOut();
        throw new AppError("invalid_credentials");
      }
      return session;
    },

    signOut: async () => {
      await browserAuth().signOut();
    },

    changePassword: async (newPassword) => {
      if (!newPasswordSchema.safeParse(newPassword).success) throw new AppError("invalid_input");
      const { error } = await browserAuth().updateUser({ password: newPassword });
      if (error === null) return;
      // "same_password" and "weak_password" are about what was typed.
      const aboutInput = error.code === "same_password" || error.code === "weak_password";
      throw new AppError(aboutInput ? "invalid_input" : "unknown");
    },
  };
}
