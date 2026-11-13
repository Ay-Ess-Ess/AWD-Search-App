import { en } from "./messages/en";

/**
 * Every piece of user-facing text lives in `src/i18n/messages`.
 *
 * There is one language today. To add another, copy `messages/en` to a new
 * folder, translate the values, type the result as `Messages`, and make
 * `useT` return it for that locale. No component has to change.
 */
export type Messages = typeof en;

/** The messages for the current language. */
export function useT(): Messages {
  return en;
}

/** The messages outside of React (metadata, plain functions). */
export function getMessages(): Messages {
  return en;
}

/** Fills `{name}` placeholders: fill("Seen by {name}", { name: "Ana" }). */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}

const pluralRules = new Intl.PluralRules("en");

/** Picks the singular or plural text and fills `{count}`: plural(2, { one: "{count} option", other: "{count} options" }). */
export function plural(count: number, forms: { one: string; other: string }): string {
  const template = pluralRules.select(count) === "one" ? forms.one : forms.other;
  return fill(template, { count });
}
