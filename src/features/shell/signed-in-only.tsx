"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";
import { can, type Permission } from "@/core/permissions";
import { useAuth } from "@/features/auth/auth-provider";

/**
 * The parts of a frame that depend on who is signed in (the account menu,
 * the demo controls, the admin sections). Put it inside a `<Suspense>`: on
 * the server it suspends, so the frame around it is still sent as HTML.
 * Renders nothing until somebody is signed in, or when they lack `permission`.
 */
export function SignedInOnly({
  permission,
  children,
}: {
  permission?: Permission;
  children: ReactNode;
}) {
  use(browser("The session lives in this browser."));

  const { state } = useAuth();
  if (state.status !== "signed_in") return null;
  if (permission !== undefined && !can(state.session.user.role, permission)) return null;
  return children;
}
