"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { can, type Permission } from "@/core/permissions";
import type { Session, User } from "@/core/types";
import { getDataSource } from "@/data";
import { ROUTES } from "@/lib/routes";

/**
 * Who is signed in.
 *
 * Components never ask the data source about the session themselves; they
 * use the hooks at the bottom of this file. That keeps one seam for the day
 * the demo session is replaced by Supabase Auth: only this provider changes.
 *
 * On the database, people sign in with their email and password (Supabase
 * Auth); the sign-in form takes the place of any page while nobody is signed
 * in. On demo data the session starts by itself (as the team owner) and the
 * "Demo data" menu switches to another person.
 *
 * Reminder: checks made here decide what the screen SHOWS. They are not
 * protection. The data source (and later the API) checks every request.
 */

export type AuthState =
  /** The session is being looked up. Show a skeleton. */
  | { status: "loading" }
  /** Nobody is signed in and no session could be started. */
  | { status: "signed_out" }
  | { status: "signed_in"; session: Session };

interface AuthContextValue {
  state: AuthState;
  /** Rejects with an `AppError` ("invalid_credentials") when sign-in fails. */
  signIn: (email: string, password: string) => Promise<void>;
  /** Signs out and loads the site again from the start. */
  signOut: () => Promise<void>;
}

/** The current session or, on demo data, one started for the team owner. */
async function lookUpSession(): Promise<Session | null> {
  const source = getDataSource();
  const session = await source.auth.getSession();
  if (session !== null || source.demo === undefined) return session;
  return source.demo.startSession();
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading" });

  // Look the session up once the page is in the browser.
  useEffect(() => {
    let cancelled = false;
    lookUpSession()
      .then((session) => {
        if (cancelled) return;
        setState(session ? { status: "signed_in", session } : { status: "signed_out" });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "signed_out" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const session = await getDataSource().auth.signIn(email, password);
      // Data loaded for the previous person must not be shown to this one.
      queryClient.clear();
      setState({ status: "signed_in", session });
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    await getDataSource().auth.signOut();
    // A full page load: nothing of the previous person stays in memory, and
    // pages kept alive in the background are dropped too.
    window.location.assign(ROUTES.search);
  }, []);

  const value = useMemo(() => ({ state, signIn, signOut }), [state, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (value === null) throw new Error("useAuth must be used inside <AuthProvider>.");
  return value;
}

/**
 * The signed-in user. Only for components below the app shell, which renders
 * its children after it has confirmed that somebody is signed in.
 */
export function useCurrentUser(): User {
  const { state } = useAuth();
  if (state.status !== "signed_in") {
    throw new Error("useCurrentUser was called while nobody is signed in.");
  }
  return state.session.user;
}

/** Whether the signed-in user may do something. Use it to show or hide controls. */
export function useCan(permission: Permission): boolean {
  return can(useCurrentUser().role, permission);
}
