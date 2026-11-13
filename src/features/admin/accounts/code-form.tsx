"use client";

/**
 * The small form inside an account's row while United waits for a
 * verification code: the code United sent to the account's phone or email,
 * and "Send code".
 */
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { AwardAccount } from "@/core/award-search";
import { useSubmitAccountCode } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

const MAX_CODE_LENGTH = 12;

export function CodeForm({ account }: { account: AwardAccount }) {
  const t = useT();
  const texts = t.adminAccounts.code;
  const toast = useToast();
  const reportError = useReportError();
  const submitCode = useSubmitAccountCode();
  const [code, setCode] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = code.trim();
    if (trimmed === "" || submitCode.isPending) return;
    submitCode.mutate(
      { accountId: account.id, code: trimmed },
      {
        onSuccess: () => {
          setCode("");
          toast.show({ title: fill(texts.done, { label: account.label }), tone: "success" });
        },
        onError: reportError,
      },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 flex flex-wrap items-center gap-2">
      <Input
        aria-label={fill(texts.label, { label: account.label })}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={MAX_CODE_LENGTH}
        placeholder={texts.placeholder}
        className="max-w-40 font-mono tracking-[0.2em]"
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <Button type="submit" variant="primary" loading={submitCode.isPending}>
        {texts.submit}
      </Button>
    </form>
  );
}
