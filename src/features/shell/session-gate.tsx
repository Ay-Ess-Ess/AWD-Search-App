"use client";

import { RefreshCw } from "lucide-react";
import { use, type ReactNode } from "react";
import { browser } from "react-dom";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useAuth } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";

/**
 * The gate both frames (the search page and /manage) sit behind:
 *  - it only renders in the browser (the session and the demo data live
 *    there), so screens below it may read the clock and browser storage;
 *  - it renders its children only when somebody is signed in, so screens
 *    below it can call `useCurrentUser()` safely.
 *
 * There is no sign-in page for now: the session starts by itself (see
 * `AuthProvider`). This gate decides what is SHOWN. It is not protection:
 * the data source (and later the API) checks every request by itself.
 */
export function SessionGate({
  skeleton,
  children,
}: {
  /** What stands in for the frame while the session is looked up. */
  skeleton: ReactNode;
  children: ReactNode;
}) {
  // On the server this suspends, and the page is sent with the skeleton from
  // the <Suspense> boundary in the route group's layout.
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

  return children;
}
