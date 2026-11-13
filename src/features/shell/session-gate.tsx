"use client";

import { RefreshCw, ShieldAlert } from "lucide-react";
import { use, type ReactNode } from "react";
import { browser } from "react-dom";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { can, type Permission } from "@/core/permissions";
import { useAuth } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";
import { ROUTES } from "@/lib/routes";

/**
 * Wraps the screen of every page, inside the page's own `<Suspense>`:
 *  - it only renders in the browser (the session and the demo data live
 *    there), so screens below it may read the clock and browser storage;
 *  - it renders its children only when somebody is signed in (and holds
 *    `permission`, when one is given), so screens below it can call
 *    `useCurrentUser()` safely.
 *
 * It sits in the page, not in the layout, so the server can render the
 * frame (top bar, admin sections, footer) and the page's loading state.
 * Next.js checks in development that every page has such an instant
 * loading state; a browser-only layout would hide the page from that check.
 *
 * There is no sign-in page for now: the session starts by itself (see
 * `AuthProvider`). This gate decides what is SHOWN. It is not protection:
 * the data source (and later the API) checks every request by itself.
 */
export function SessionGate({
  skeleton,
  permission,
  children,
}: {
  /** What stands in for the screen while the session is looked up. */
  skeleton: ReactNode;
  /** Shows an explanation instead of the screen to people without it. */
  permission?: Permission;
  children: ReactNode;
}) {
  // On the server this suspends, and the page is sent with the fallback of
  // the page's <Suspense> boundary.
  use(browser("The session and the demo data live in this browser."));

  const t = useT();
  const { state } = useAuth();

  if (state.status === "loading") return skeleton;

  if (state.status === "signed_out") {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-16">
        <EmptyState
          title={t.common.session.title}
          headingLevel={1}
          description={t.common.session.body}
          action={
            <Button
              iconLeft={<RefreshCw className="size-4" aria-hidden="true" />}
              onClick={() => window.location.reload()}
            >
              {t.common.session.reload}
            </Button>
          }
        />
      </div>
    );
  }

  // Members who open an admin address see an explanation instead (the data
  // source would refuse their requests anyway).
  if (permission !== undefined && !can(state.session.user.role, permission)) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-16">
        <EmptyState
          icon={<ShieldAlert className="size-6" aria-hidden="true" />}
          title={t.common.adminAccess.title}
          headingLevel={1}
          description={t.common.adminAccess.body}
          action={<ButtonLink href={ROUTES.search}>{t.common.adminAccess.action}</ButtonLink>}
        />
      </div>
    );
  }

  return children;
}
