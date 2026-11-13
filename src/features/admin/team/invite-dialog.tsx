"use client";

/**
 * The "Invite a person" window of the Team page: name, email and role.
 *
 * The Team page gives this component a new `key` every time it opens the
 * window, so the form always starts empty.
 */
import { useId, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { errorCode } from "@/core/errors";
import { fieldErrors, inviteSchema, type ValidationMessageKey } from "@/core/validation";
import { useInviteUser } from "@/data/hooks";
import { fill, useT } from "@/i18n";
import { useReportError } from "@/lib/use-report-error";

/** Nobody is invited as an owner: ownership is given later, by an owner. */
type InviteRole = "member" | "admin";

/** The validation message of each field that failed the check, by field name. */
type InviteErrors = Partial<Record<string, ValidationMessageKey>>;

export function InviteDialog({
  open,
  onOpenChange,
  mayInviteAdmins,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** True for people who may manage roles. Everybody else can only invite members. */
  mayInviteAdmins: boolean;
}) {
  const t = useT();
  const texts = t.adminTeam.inviteDialog;
  const toast = useToast();
  const reportError = useReportError();
  const inviteUser = useInviteUser();

  // The buttons sit in the footer of the window, outside the <form>. The id
  // is what connects the submit button to the form.
  const formId = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("member");
  const [errors, setErrors] = useState<InviteErrors>({});
  // Set when the data source answers that this email is already on the team.
  const [emailExists, setEmailExists] = useState(false);

  const roleOptions: SelectOption[] = [{ value: "member", label: t.common.roles.member }];
  if (mayInviteAdmins) roleOptions.push({ value: "admin", label: t.common.roles.admin });

  function errorText(field: "name" | "email" | "role"): string | undefined {
    const messageKey = errors[field];
    return messageKey === undefined ? undefined : t.common.validation[messageKey];
  }

  // A wrongly typed address is reported first; "already on the team" can only
  // be the answer to an address that was valid enough to be sent.
  const emailError = errorText("email") ?? (emailExists ? texts.exists : undefined);

  function handleEmailChange(nextEmail: string) {
    setEmail(nextEmail);
    // The answer was about the old address, so it no longer applies.
    setEmailExists(false);
  }

  function handleOpenChange(nextOpen: boolean) {
    // While the invitation is being sent the window must stay: closing it now
    // would hide the result (or the error) of what was just submitted.
    if (inviteUser.isPending && !nextOpen) return;
    onOpenChange(nextOpen);
  }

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
      onSuccess: (invited) => {
        onOpenChange(false);
        toast.show({ title: fill(texts.done, { email: invited.email }), tone: "success" });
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
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      title={texts.title}
      description={texts.description}
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            disabled={inviteUser.isPending}
            onClick={() => handleOpenChange(false)}
          >
            {t.common.actions.cancel}
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={inviteUser.isPending}>
            {texts.submit}
          </Button>
        </>
      }
    >
      {/* noValidate: the checks and their messages come from inviteSchema, not from the browser. */}
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label={texts.name} error={errorText("name")}>
          {(control) => (
            <Input
              {...control}
              name="name"
              autoComplete="off"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>

        <Field label={texts.email} error={emailError}>
          {(control) => (
            <Input
              {...control}
              type="email"
              name="email"
              autoComplete="off"
              required
              value={email}
              onChange={(event) => handleEmailChange(event.target.value)}
            />
          )}
        </Field>

        <Field
          label={texts.role}
          hint={mayInviteAdmins ? undefined : texts.adminNeedsOwner}
          error={errorText("role")}
        >
          {(control) => (
            <Select
              {...control}
              name="role"
              value={role}
              onValueChange={(value) => setRole(value === "admin" ? "admin" : "member")}
              options={roleOptions}
            />
          )}
        </Field>
      </form>
    </Dialog>
  );
}
