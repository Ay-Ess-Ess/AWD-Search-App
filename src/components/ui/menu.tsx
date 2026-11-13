"use client";

/**
 * A dropdown menu of actions that opens from a button (the "⋯" menu of a row).
 *
 * Base UI supplies the keyboard behaviour: arrow keys move between items,
 * typing a letter jumps to the item that starts with it, Enter chooses and
 * Escape closes.
 */
import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ReactElement, ReactNode } from "react";

import { cn } from "@/lib/cn";

export type MenuItem =
  | {
      key: string;
      label: string;
      icon?: ReactNode;
      onSelect: () => void;
      /** "danger" marks an action that cannot be undone. */
      tone?: "default" | "danger";
      disabled?: boolean;
    }
  | { key: string; separator: true };

export function Menu({
  trigger,
  label,
  items,
  align = "start",
}: {
  /** The element that opens the menu. It must be a <button> (the kit's Button and IconButton are). */
  trigger: ReactElement;
  /** Names the menu for screen readers, for example "Actions for this option". */
  label: string;
  items: ReadonlyArray<MenuItem>;
  align?: "start" | "end";
}) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner align={align} sideOffset={4} className="z-50">
          <BaseMenu.Popup
            aria-label={label}
            className="min-w-40 rounded-md border border-border bg-surface py-1 text-fg shadow-md transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0"
          >
            {items.map((item) =>
              "separator" in item ? (
                <BaseMenu.Separator key={item.key} className="my-1 border-t border-border" />
              ) : (
                <BaseMenu.Item
                  key={item.key}
                  // The text used when the user types a letter to jump to an item.
                  label={item.label}
                  disabled={item.disabled}
                  onClick={item.onSelect}
                  className={cn(
                    // The focus outline is drawn just inside the item so the edge of the menu does not cut it off.
                    "flex min-h-8 cursor-default items-center gap-2 px-3 py-1.5 text-base -outline-offset-2 select-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
                    item.tone === "danger"
                      ? "text-danger data-highlighted:bg-danger-soft"
                      : "text-fg data-highlighted:bg-sunken",
                  )}
                >
                  {item.icon}
                  {item.label}
                </BaseMenu.Item>
              ),
            )}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
