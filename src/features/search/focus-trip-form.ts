/**
 * Moves keyboard focus into the trip form.
 *
 * The fields are found in the page itself instead of through one ref per
 * field: the UI kit marks an invalid control with aria-invalid, and the order
 * of the elements on the page is the order of the fields.
 */

/** Focuses the first field that shows an error. Call it after the errors are on screen. */
export function focusFirstInvalidField(fields: HTMLElement | null): void {
  fields?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

/** Focuses the first field of the form (From). */
export function focusFirstField(fields: HTMLElement | null): void {
  fields?.querySelector<HTMLElement>("input, select")?.focus();
}
