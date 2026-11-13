"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Popover } from "@/components/ui/popover";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useCurrentUser } from "@/features/auth/auth-provider";
import { useT } from "@/i18n";
import { applyThemeChoice, readThemeChoice, THEME_CHOICES, type ThemeChoice } from "@/lib/theme";

/** "Sam Rivera" becomes "SR". */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.charAt(0) ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.charAt(0) ?? "") : "";
  return (first + last).toUpperCase();
}

/**
 * The account button in the top bar: who is signed in and the theme. There
 * is no sign-out while the site has no sign-in page.
 */
export function AccountMenu() {
  const t = useT();
  const user = useCurrentUser();
  const [theme, setTheme] = useState<ThemeChoice>(() => readThemeChoice());

  function chooseTheme(value: string) {
    const choice = THEME_CHOICES.find((option) => option === value) ?? "system";
    applyThemeChoice(choice);
    setTheme(choice);
  }

  return (
    <Popover
      title={t.common.account.menu}
      align="end"
      trigger={
        <button
          type="button"
          className="flex h-8 items-center gap-2 rounded-md px-1.5 text-base hover:bg-sunken"
          aria-label={t.common.account.menu}
        >
          <span
            aria-hidden="true"
            className="grid size-6 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
          >
            {initials(user.name)}
          </span>
          <span className="hidden max-w-40 truncate md:inline">{user.name}</span>
          <ChevronDown className="size-4 text-fg-subtle" aria-hidden="true" />
        </button>
      }
    >
      <div className="w-64 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-medium">{user.name}</p>
            <Badge tone="accent">{t.common.roles[user.role]}</Badge>
          </div>
          <p className="truncate text-sm text-fg-muted">{user.email}</p>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-fg-muted">{t.common.theme.label}</p>
          <SegmentedControl
            label={t.common.theme.label}
            size="sm"
            value={theme}
            onValueChange={chooseTheme}
            options={THEME_CHOICES.map((choice) => ({
              value: choice,
              label: t.common.theme[choice],
            }))}
          />
        </div>
      </div>
    </Popover>
  );
}
