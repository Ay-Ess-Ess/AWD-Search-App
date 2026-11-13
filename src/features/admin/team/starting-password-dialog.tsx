"use client";

/**
 * Shown to an admin once, right after adding a person or resetting their
 * password: the starting password to hand over. There is no email sending,
 * so this is how the person gets in; they then choose their own password.
 */
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { fill, useT } from "@/i18n";

/** Who the password is for, and the password itself. */
export interface RevealedPassword {
  name: string;
  email: string;
  password: string;
}

export function StartingPasswordDialog({
  revealed,
  onClose,
}: {
  /** Null while there is nothing to show. */
  revealed: RevealedPassword | null;
  onClose: () => void;
}) {
  const t = useT();
  const texts = t.account.startingPassword;
  const toast = useToast();

  function copy(password: string) {
    navigator.clipboard
      .writeText(password)
      .then(() => toast.show({ title: texts.copied, tone: "success" }))
      // Copying can be blocked; the password is still on screen to type over.
      .catch(() => undefined);
  }

  return (
    <Dialog
      open={revealed !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={revealed === null ? "" : fill(texts.title, { name: revealed.name })}
      description={
        revealed === null
          ? undefined
          : fill(texts.body, { name: revealed.name, email: revealed.email })
      }
      size="sm"
      footer={
        revealed === null ? undefined : (
          <>
            <Button onClick={() => copy(revealed.password)}>{texts.copy}</Button>
            <Button variant="primary" onClick={onClose}>
              {texts.done}
            </Button>
          </>
        )
      }
    >
      {revealed === null ? null : (
        <div className="grid gap-2">
          <output
            aria-label={fill(texts.title, { name: revealed.name })}
            className="block rounded-md border border-border bg-bg px-3 py-2.5 text-center font-mono text-lg font-bold tracking-wide select-all"
          >
            {revealed.password}
          </output>
          <p className="text-sm text-fg-muted">{texts.onlyNow}</p>
        </div>
      )}
    </Dialog>
  );
}
