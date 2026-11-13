"use client";

/**
 * The invite box at the top of the Team page, as in the design: name and
 * email, the role chips and the lime "Send invite" button, all in one row on
 * a wide screen. After an invitation the box is empty again, and on the
 * database the new person's starting password is shown once.
 */
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { errorCode } from "@/core/errors";
import { fieldErrors, inviteSchema, type ValidationMessageKey } from "@/core/validation";
import { useInviteUser } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";
import { StartingPasswordDialog, type RevealedPassword } from "./starting-password-dialog";

/** Nobody is invited as an owner: ownership is given later, by an owner. */
type InviteRole = "member" | "admin";

/** The validation message of each field that failed the check, by field name. */
type InviteErrors = Partial<Record<string, ValidationMessageKey>>;

export function InviteCard({ mayInviteAdmins }: { mayInviteAdmins: boolean }) {
  const t = useT();
  const texts = t.adminTeam.invite;
  const toast = useToast();
  const reportError = useReportError();
  const inviteUser = useInviteUser();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("member");
  const [errors, setErrors] = useState<InviteErrors>({});
  // Set when the data source answers that this email is already on the team.
  const [emailExists, setEmailExists] = useState(false);
  const [revealed, setRevealed] = useState<RevealedPassword | null>(null);

  const roleOptions = [{ value: "member", label: t.common.roles.member }];
  if (mayInviteAdmins) roleOptions.unshift({ value: "admin", label: t.common.roles.admin });

  function errorText(field: "name" | "email" | "role"): string | undefined {
    const messageKey = errors[field];
    return messageKey === undefined ? undefined : t.common.validation[messageKey];
  }

  // A wrongly typed address is reported first; "already on the team" can only
  // be the answer to an address that was valid enough to be sent.
  const emailError = errorText("email") ?? (emailExists ? texts.exists : undefined);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Pressing Enter in a field submits the form even while the button is busy.
    if (inviteUser.isPending) return;

    const checked = inviteSchema.safeParse({ name, email: email.trim(), role });
    if (!checked.success) {
      setErrors(fieldErrors(checked.error));
      return;
    }
    setErrors({});
    setEmailExists(false);

    inviteUser.mutate(checked.data, {
      onSuccess: ({ user: invited, startingPassword }) => {
        toast.show({ title: fill(texts.done, { email: invited.email }), tone: "success" });
        setName("");
        setEmail("");
        setRole("member");
        // On demo data there is no password to hand over.
        if (startingPassword !== null) {
          setRevealed({ name: invited.name, email: invited.email, password: startingPassword });
        }
      },
      onError: (error) => {
        // "conflict" has a precise meaning here, so it is explained next to
        // the field that causes it instead of in a general error toast.
        if (errorCode(error) === "conflict") {
          setEmailExists(true);
          return;
        }
        reportError(error);
      },
    });
  }

  return (
    <>
      {/* noValidate: the checks and their messages come from inviteSchema, not from the browser. */}
      <form
        noValidate
        onSubmit={handleSubmit}
        aria-label={texts.title}
        className="flex flex-wrap items-end gap-x-3.5 gap-y-2.5 rounded-lg border border-border bg-surface p-4"
      >
        <Field label={texts.name} error={errorText("name")} className="min-w-0 flex-[1_1_180px]">
          {(control) => (
            <Input
              {...control}
              name="name"
              autoComplete="off"
              placeholder={texts.namePlaceholder}
              className="min-h-12"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>

        <Field label={texts.email} error={emailError} className="min-w-0 flex-[2_1_240px]">
          {(control) => (
            <Input
              {...control}
              type="email"
              name="email"
              autoComplete="off"
              placeholder={texts.emailPlaceholder}
              className="min-h-12"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                // The answer was about the old address, so it no longer applies.
                setEmailExists(false);
              }}
            />
          )}
        </Field>

        <ChipGroup
          label={texts.role}
          value={role}
          onValueChange={(value) => setRole(value === "admin" ? "admin" : "member")}
          options={roleOptions}
          className="[&>button]:min-h-12 [&>button]:px-4"
        />

        <Button
          type="submit"
          variant="primary"
          loading={inviteUser.isPending}
          className="min-h-12 flex-[1_1_140px] text-base"
        >
          {texts.submit}
        </Button>

        {!mayInviteAdmins ? (
          <p className="basis-full text-sm text-fg-muted">{texts.adminNeedsOwner}</p>
        ) : null}
      </form>

      <StartingPasswordDialog revealed={revealed} onClose={() => setRevealed(null)} />
    </>
  );
}
