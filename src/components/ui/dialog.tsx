"use client";

/**
 * Modal dialogs.
 *
 * `Dialog` is a centred window for a short task (a small form, some details).
 * `ConfirmDialog` asks "are you sure?" before something that matters.
 *
 * Both are built on Base UI, which traps keyboard focus inside the window,
 * closes it on Escape and puts focus back where it was when the window closes.
 */
import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useT } from "@/i18n";
import { cn } from "@/lib/cn";

const BACKDROP_CLASSES =
  "fixed inset-0 z-50 bg-overlay transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0";

const PANEL_CLASSES =
  "flex max-h-full w-full flex-col rounded-xl border border-border bg-surface text-fg shadow-xl transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0";

const SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "max-w-[440px]",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

const TITLE_CLASSES = "text-xl font-extrabold tracking-[-0.02em] text-balance";

// Hidden inputs are left out because they cannot take focus at all.
const FIELD_SELECTOR =
  'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href]';

/**
 * Decides what gets keyboard focus when a dialog or drawer opens.
 *
 * Base UI would focus the first control in the window, which is the close
 * button in the header. Starting in the first field of the body saves a Tab
 * press on every form. With nothing to focus in the body, returning `true`
 * keeps the Base UI default.
 */
export function firstFieldIn(body: HTMLElement | null): HTMLElement | true {
  if (body === null) return true;

  const fields = Array.from(body.querySelectorAll<HTMLElement>(FIELD_SELECTOR));
  // A negative tabIndex marks a control the Tab key skips, such as the
  // options of a segmented control that are not selected. Focus must start
  // on a control the user could also have reached with Tab.
  return fields.find((field) => field.tabIndex >= 0) ?? true;
}

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Usually the action buttons. They stay visible while the body scrolls. */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
}: DialogProps) {
  const t = useT();
  const bodyRef = useRef<HTMLDivElement>(null);

  // Base UI calls this once the dialog has opened, so the body is on the page by then.
  function chooseInitialFocus() {
    return firstFieldIn(bodyRef.current);
  }

  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={BACKDROP_CLASSES} />
        <BaseDialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <BaseDialog.Popup
            initialFocus={chooseInitialFocus}
            className={cn(PANEL_CLASSES, SIZE_CLASSES[size])}
          >
            <div className="flex items-start justify-between gap-3 pt-5 pr-4 pl-5">
              <div className="min-w-0 space-y-2">
                <BaseDialog.Title className={TITLE_CLASSES}>{title}</BaseDialog.Title>
                {description !== undefined ? (
                  <BaseDialog.Description className="text-fg-muted text-pretty">
                    {description}
                  </BaseDialog.Description>
                ) : null}
              </div>
              <BaseDialog.Close
                render={<IconButton label={t.ui.close} variant="secondary" size="md" />}
              >
                <X className="size-4" aria-hidden="true" />
              </BaseDialog.Close>
            </div>

            {/* Only the body scrolls, so the title and the buttons never leave the screen. */}
            <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {children}
            </div>

            {footer !== undefined ? (
              <div className="flex flex-wrap justify-end gap-2 px-5 pb-5">{footer}</div>
            ) : null}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  /** Defaults to "Cancel". */
  cancelLabel?: string;
  /** "danger" is for actions that cannot be undone, such as deleting. */
  tone?: "default" | "danger";
  /** True while the confirmed action is running. */
  busy?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel,
  tone = "default",
  busy = false,
  onConfirm,
}: ConfirmDialogProps) {
  const t = useT();

  function handleOpenChange(nextOpen: boolean) {
    // While the action runs the dialog must stay: closing it now would hide
    // the result (or the error) of what the user just confirmed.
    if (busy && !nextOpen) return;
    onOpenChange(nextOpen);
  }

  // An alert dialog does not close when the user clicks outside it, so a
  // stray click can never answer the question. Focus starts on Cancel, the
  // first button, which is the safe choice.
  return (
    <BaseAlertDialog.Root open={open} onOpenChange={handleOpenChange}>
      <BaseAlertDialog.Portal>
        <BaseAlertDialog.Backdrop className={BACKDROP_CLASSES} />
        <BaseAlertDialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <BaseAlertDialog.Popup className={cn(PANEL_CLASSES, SIZE_CLASSES.sm)}>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 pt-5">
              <BaseAlertDialog.Title className={TITLE_CLASSES}>{title}</BaseAlertDialog.Title>
              {description !== undefined ? (
                // A <div> instead of the default <p>, because the description may contain block elements.
                <BaseAlertDialog.Description
                  render={<div />}
                  className="text-base text-fg-muted text-pretty"
                >
                  {description}
                </BaseAlertDialog.Description>
              ) : null}
              {children}
            </div>

            <div className="flex flex-wrap justify-end gap-2 px-5 pt-[18px] pb-5">
              <Button variant="secondary" disabled={busy} onClick={() => handleOpenChange(false)}>
                {cancelLabel ?? t.ui.cancel}
              </Button>
              <Button
                variant={tone === "danger" ? "danger" : "primary"}
                loading={busy}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </BaseAlertDialog.Popup>
        </BaseAlertDialog.Viewport>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
}
