"use client";

/**
 * The box at the top of Admin → United accounts: name, MileagePlus number
 * and password, and "Add account". The search computer then signs in to
 * the new account by itself.
 */
import { useToast } from "@/components/ui/toast";
import { useAddAwardAccount } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";
import { AccountForm } from "./account-form";

export function AddAccountForm() {
  const t = useT();
  const texts = t.adminAccounts.form;
  const toast = useToast();
  const reportError = useReportError();
  const addAccount = useAddAwardAccount();

  return (
    <AccountForm
      title={texts.addTitle}
      submitLabel={texts.add}
      busy={addAccount.isPending}
      className="rounded-lg border border-border bg-surface p-4"
      onSubmit={async (input) => {
        try {
          await addAccount.mutateAsync(input);
          toast.show({ title: fill(texts.added, { label: input.label }), tone: "success" });
          return true;
        } catch (error) {
          reportError(error);
          return false;
        }
      }}
    />
  );
}
