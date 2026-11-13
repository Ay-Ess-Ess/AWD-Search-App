/**
 * Light and dark theme.
 *
 * The site follows the operating system unless the person picks a theme.
 * A picked theme is remembered in localStorage and written to <html> as
 * `data-theme="light"` or `data-theme="dark"`; no attribute means "system".
 * The colours themselves are defined in `src/app/globals.css`.
 */

export const THEME_STORAGE_KEY = "milepost.theme";

export const THEME_CHOICES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

/**
 * Runs in <head> before the page paints, so a forced theme never flashes the
 * wrong colours. Keep it tiny and free of dependencies: it is inlined as text.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

/** The remembered choice. Browser only. */
export function readThemeChoice(): ThemeChoice {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system"; // storage can be blocked, for example in private browsing
  }
}

/** Applies a choice to the page and remembers it. Browser only. */
export function applyThemeChoice(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);

  try {
    if (choice === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // The theme still applies to this page; it just will not be remembered.
  }
}
