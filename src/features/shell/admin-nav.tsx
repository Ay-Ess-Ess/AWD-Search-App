"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { connectorHealth } from "@/core/airlines/health";
import type { LiveSearchStatus } from "@/core/award-search";
import { currentRules } from "@/core/pricing";
import {
  useAirlines,
  useAuditLog,
  useLiveSearchStatus,
  usePriceRules,
  useSearches,
  useTeam,
} from "@/data/hooks";
import { useCan } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { ROUTES } from "@/lib/routes";
import { useNow } from "@/lib/use-now";

/**
 * The badge of "United accounts": "!" in red when something needs an admin
 * (the worker is not running, United refuses it or banned an account, an
 * account needs its one-time code, or nobody is signed in to any account);
 * otherwise signed-in accounts / all.
 */
function accountsBadge(status: LiveSearchStatus | undefined): Pick<Section, "badge" | "alert"> {
  if (status === undefined) return {};
  if (!status.online) return { badge: "!", alert: true };
  const { accounts, machineBlock } = status.worker;
  const ready = accounts.filter((account) => account.state === "ready").length;
  const banned = accounts.some((account) => account.state === "banned");
  const awaitingCode = accounts.some((account) => account.state === "awaiting_code");
  if (machineBlock !== null || banned || awaitingCode || (accounts.length > 0 && ready === 0)) {
    return { badge: "!", alert: true };
  }
  return { badge: `${ready}/${accounts.length}` };
}

interface Section {
  href: Route;
  label: string;
  /** The small count on the right, e.g. "1/1" airlines on, or "!" when a connector is broken. */
  badge?: string;
  /** True when the badge is a warning (shown in red). */
  alert?: boolean;
}

/**
 * The list of admin sections, as in the design: a column on the left on wide
 * screens, wrapping rows above the page on narrow ones. Each section shows a
 * small count once its data has loaded.
 */
export function AdminNav() {
  const t = useT();
  const pathname = usePathname();
  const now = useNow();
  const labels = t.common.adminNav;

  const searches = useSearches();
  const airlines = useAirlines();
  const rules = usePriceRules();
  const team = useTeam();
  const canViewAudit = useCan("audit.view");
  const audit = useAuditLog();
  const canManageAccounts = useCan("accounts.manage");
  const liveSearch = useLiveSearchStatus(canManageAccounts);

  const broken = (airlines.data ?? []).some(
    (airline) => airline.enabled && connectorHealth(airline, now) === "error",
  );
  const airlinesOn = (airlines.data ?? []).filter((airline) => airline.enabled).length;

  const sections: Section[] = [
    { href: ROUTES.manage, label: labels.dashboard },
    {
      href: ROUTES.manageSearches,
      label: labels.searches,
      badge: searches.data === undefined ? undefined : String(searches.data.length),
    },
    {
      href: ROUTES.manageAirlines,
      label: labels.airlines,
      badge:
        airlines.data === undefined
          ? undefined
          : broken
            ? "!"
            : `${airlinesOn}/${airlines.data.length}`,
      alert: broken,
    },
    {
      href: ROUTES.managePricing,
      label: labels.pricing,
      badge: rules.data === undefined ? undefined : String(currentRules(rules.data, now).length),
    },
    {
      href: ROUTES.manageTeam,
      label: labels.team,
      badge: team.data === undefined ? undefined : String(team.data.length),
    },
  ];
  if (canManageAccounts) {
    sections.splice(3, 0, {
      href: ROUTES.manageAccounts,
      label: labels.accounts,
      ...accountsBadge(liveSearch.data),
    });
  }
  if (canViewAudit) {
    sections.push({
      href: ROUTES.manageAudit,
      label: labels.audit,
      badge: audit.data === undefined ? undefined : String(audit.data.length),
    });
  }

  return (
    <nav
      aria-label={labels.label}
      className="w-full min-[860px]:sticky min-[860px]:top-[76px] min-[860px]:w-52 min-[860px]:shrink-0"
    >
      {/* Narrow screens wrap the links so every section stays visible; a row
          that scrolls sideways would hide most of them, often the current one. */}
      <ul className="flex flex-wrap gap-0.5 min-[860px]:flex-col">
        {sections.map((section) => {
          // The dashboard lives at "/manage", which every admin address starts with.
          const active =
            section.href === ROUTES.manage
              ? pathname === ROUTES.manage
              : pathname.startsWith(section.href);
          return (
            <li key={section.href}>
              <Link
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-2.5 rounded-md px-3 text-[0.875rem] font-bold whitespace-nowrap transition-colors duration-150",
                  active ? "bg-sunken text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                {section.label}
                {section.badge !== undefined ? (
                  <span
                    className={cn(
                      "font-mono text-xs font-bold",
                      section.alert ? "text-danger" : "text-fg-muted",
                    )}
                  >
                    {section.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
