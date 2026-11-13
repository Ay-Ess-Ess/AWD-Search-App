"use client";

/**
 * Toasts: short messages in the corner of the screen that confirm an action
 * or report a failure, and go away by themselves.
 *
 * `ToastProvider` is mounted once at the app root. Any component below it
 * calls `useToast().show({ title: "Saved" })`.
 *
 * Base UI does the hard parts: it announces each toast to screen readers,
 * removes it after a few seconds, and pauses that countdown while the pointer
 * or keyboard focus is on the toasts, so nobody loses a message while reading
 * it. Base UI creates its timers after render, never during it.
 */
import { Toast as BaseToast } from "@base-ui/react/toast";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { useMemo, type ReactNode } from "react";

import { useT } from "@/i18n";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: "neutral" | "success" | "danger";
}

type ToastTone = NonNullable<ToastInput["tone"]>;

const MAX_VISIBLE_TOASTS = 3;
const AUTO_DISMISS_MS = 5000;

/** The icon in front of the title. Its colour is the only coloured part of a toast. */
function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === "success") return <CircleCheck className="size-4 text-accent" aria-hidden="true" />;
  if (tone === "danger") return <CircleAlert className="size-4 text-danger" aria-hidden="true" />;
  return <Info className="size-4 opacity-70" aria-hidden="true" />;
}

/** Base UI stores the tone as free text, so it is narrowed back to the three tones we know. */
function readTone(type: string | undefined): ToastTone {
  if (type === "success" || type === "danger") return type;
  return "neutral";
}

/** Draws the toasts that are currently on screen, newest first. */
function ToastList() {
  const t = useT();
  const { toasts } = BaseToast.useToastManager();

  return toasts.map((toast) => (
    <BaseToast.Root
      key={toast.id}
      toast={toast}
      // Base UI keeps toasts beyond the limit in the list and marks them
      // "limited"; hiding them is what keeps at most three on screen.
      // The design: a dark bar at the bottom of the screen (ink on the page colour).
      className="flex items-start gap-2 rounded-md bg-fg py-2.5 pr-2 pl-4 text-bg shadow-md transition-opacity duration-150 data-ending-style:opacity-0 data-limited:hidden data-starting-style:opacity-0"
    >
      <span className="flex h-5 shrink-0 items-center">
        <ToneIcon tone={readTone(toast.type)} />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <BaseToast.Title className="text-[0.875rem] font-semibold break-words">
          {toast.title}
        </BaseToast.Title>
        {toast.description !== undefined ? (
          <BaseToast.Description className="text-sm break-words opacity-75">
            {toast.description}
          </BaseToast.Description>
        ) : null}
      </div>
      <BaseToast.Close
        aria-label={t.ui.dismiss}
        className="-my-1 grid size-7 shrink-0 place-items-center rounded-sm opacity-70 hover:opacity-100"
      >
        <X className="size-4" aria-hidden="true" />
      </BaseToast.Close>
    </BaseToast.Root>
  ));
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useT();

  return (
    <BaseToast.Provider limit={MAX_VISIBLE_TOASTS} timeout={AUTO_DISMISS_MS}>
      {children}
      <BaseToast.Portal>
        {/* Above dialogs and drawers (z-50), so an error raised inside one is not hidden behind it. */}
        <BaseToast.Viewport
          aria-label={t.ui.notifications}
          className="fixed bottom-6 left-1/2 z-60 flex w-max max-w-[calc(100vw-1.75rem)] -translate-x-1/2 flex-col items-center gap-2"
        >
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}

export function useToast(): { show: (toast: ToastInput) => void } {
  const { add } = BaseToast.useToastManager();

  // The same object on every render, so callers can list it in hook dependencies.
  return useMemo(
    () => ({
      show: (toast: ToastInput) => {
        const tone = toast.tone ?? "neutral";
        add({
          title: toast.title,
          description: toast.description,
          type: tone,
          // "high" makes screen readers interrupt and read an error at once;
          // everything else waits politely until they finish speaking.
          priority: tone === "danger" ? "high" : "low",
        });
      },
    }),
    [add],
  );
}
