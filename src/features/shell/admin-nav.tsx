"use client";

import { ClipboardList, History, LayoutDashboard, Plane, Puzzle, Tags, Users } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { ROUTES } from "@/lib/routes";

/** The list of admin sections: a column on wide screens, wrapping rows on narrow ones. */
export function AdminNav() {
  const t = useT();
  const pathname = usePathname();
  const iconClass = "size-4 shrink-0";

  const sections: Array<{ href: Route; label: string; icon: ReactNode }> = [
    {
      href: ROUTES.manage,
      label: t.common.adminNav.dashboard,
      icon: <LayoutDashboard className={iconClass} aria-hidden="true" />,
    },
    {
      href: ROUTES.manageSearches,
      label: t.common.adminNav.searches,
      icon: <History className={iconClass} aria-hidden="true" />,
    },
    {
      href: ROUTES.manageAirlines,
      label: t.common.adminNav.airlines,
      icon: <Plane className={iconClass} aria-hidden="true" />,
    },
    {
      href: ROUTES.managePricing,
      label: t.common.adminNav.pricing,
      icon: <Tags className={iconClass} aria-hidden="true" />,
    },
    {
      href: ROUTES.manageTeam,
      label: t.common.adminNav.team,
      icon: <Users className={iconClass} aria-hidden="true" />,
    },
    {
      href: ROUTES.manageExtension,
      label: t.common.adminNav.extension,
      icon: <Puzzle className={iconClass} aria-hidden="true" />,
    },
    {
      href: ROUTES.manageAudit,
      label: t.common.adminNav.audit,
      icon: <ClipboardList className={iconClass} aria-hidden="true" />,
    },
  ];

  return (
    <nav aria-label={t.common.adminNav.label} className="lg:w-52 lg:shrink-0">
      {/* Narrow screens wrap the links so every section stays visible; a row
          that scrolls sideways would hide most of them, often the current one. */}
      <ul className="flex flex-wrap gap-1 lg:sticky lg:top-18 lg:flex-col lg:flex-nowrap">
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
                  "flex h-8 items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-base",
                  active
                    ? "bg-accent-soft font-medium text-accent"
                    : "text-fg-muted hover:bg-sunken hover:text-fg",
                )}
              >
                {section.icon}
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
