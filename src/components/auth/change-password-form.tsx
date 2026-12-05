"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { changePasswordAction } from "@/lib/auth/actions";
import { PASSWORD_MIN } from "@/lib/auth/validation";
import { PasswordInput } from "./password-input";
import { useActionForm } from "./use-action-form";

/** Change password (also the forced step after an advisor reset). */
export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const { state, pending, formProps } = useActionForm(changePasswordAction, null);
  // Clear the fields after a successful (non-forced) change.
  const [formKey, setFormKey] = useState(0);
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state?.ok) setFormKey((k) => k + 1);
  }

  const errors = {
    currentPassword: getFieldError(state, "currentPassword"),
    newPassword: getFieldError(state, "newPassword"),
    confirmPassword: getFieldError(state, "confirmPassword"),
  };
  const describedBy = (name: keyof typeof errors, help?: string) =>
    [errors[name] ? `cp-${name}-error` : null, help].filter(Boolean).join(" ") || undefined;

  return (
    <form key={formKey} {...formProps} noValidate className="flex flex-col gap-6">
      <FormMessage result={state} />
      <FieldGroup className="gap-5">
        <Field data-invalid={errors.currentPassword ? true : undefined}>
          <FieldLabel htmlFor="cp-currentPassword">{forced ? "Temporary password" : "Current password"}</FieldLabel>
          <PasswordInput
            id="cp-currentPassword"
            name="currentPassword"
            autoComplete="current-password"
            required
            aria-invalid={errors.currentPassword ? true : undefined}
            aria-describedby={describedBy("currentPassword")}
            className="h-10"
          />
          <FieldError id="cp-currentPassword-error">{errors.currentPassword}</FieldError>
        </Field>
        <Field data-invalid={errors.newPassword ? true : undefined}>
          <FieldLabel htmlFor="cp-newPassword">New password</FieldLabel>
          <PasswordInput
            id="cp-newPassword"
            name="newPassword"
            autoComplete="new-password"
            minLength={PASSWORD_MIN}
            required
            aria-invalid={errors.newPassword ? true : undefined}
            aria-describedby={describedBy("newPassword", "cp-newPassword-help")}
            className="h-10"
          />
          <FieldError id="cp-newPassword-error">{errors.newPassword}</FieldError>
          <FieldDescription id="cp-newPassword-help">
            At least {PASSWORD_MIN} characters. A short phrase you&apos;ll remember works great.
          </FieldDescription>
        </Field>
        <Field data-invalid={errors.confirmPassword ? true : undefined}>
          <FieldLabel htmlFor="cp-confirmPassword">Type it again</FieldLabel>
          <PasswordInput
            id="cp-confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            required
            aria-invalid={errors.confirmPassword ? true : undefined}
            aria-describedby={describedBy("confirmPassword")}
            className="h-10"
          />
          <FieldError id="cp-confirmPassword-error">{errors.confirmPassword}</FieldError>
        </Field>
      </FieldGroup>
      <Button type="submit" size="lg" className="h-11 text-base" disabled={pending} aria-busy={pending || undefined}>
        {pending ? (
          <>
            <Spinner aria-hidden data-icon="inline-start" />
            Saving…
          </>
        ) : (
          "Save new password"
        )}
      </Button>
    </form>
  );
}
