"use client";

import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { useT } from "@/i18n";
import { applyThemeChoice, readThemeChoice } from "@/lib/theme";

type Theme = "light" | "dark";

/** The theme on screen right now: the one picked, or the system's. Browser only. */
function currentTheme(): Theme {
  const choice = readThemeChoice();
  if (choice !== "system") return choice;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * The "◐ Dark" pill of the design: one press switches between light and
 * dark. The label names the theme it switches TO. Browser only (it reads the
 * remembered choice), so it sits inside `SignedInOnly` in the top bars.
 */
export function ThemeToggle() {
  const t = useT();
  const [theme, setTheme] = useState<Theme>(() => currentTheme());

  // Follow the system while the person has not picked a theme.
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => setTheme(currentTheme());
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  const next: Theme = theme === "light" ? "dark" : "light";

  function toggle() {
    applyThemeChoice(next);
    setTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.common.theme.switchTo[next]}
      className={buttonClasses({ variant: "pill", size: "sm" })}
    >
      <span aria-hidden="true">◐</span>
      {t.common.theme[next]}
    </button>
  );
}
