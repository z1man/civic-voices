"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { signInAction } from "@/lib/auth/actions";
import { PasswordInput } from "./password-input";
import { useActionForm } from "./use-action-form";

/** Username + password sign-in. `next` is re-validated on the server. */
export function LoginForm({ next }: { next?: string }) {
  const { state, pending, formProps } = useActionForm(signInAction, null);
  const usernameError = getFieldError(state, "username");
  const passwordError = getFieldError(state, "password");

  return (
    <form {...formProps} noValidate className="flex flex-col gap-6">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <FormMessage result={state} />
      <FieldGroup className="gap-5">
        <Field data-invalid={usernameError ? true : undefined}>
          <FieldLabel htmlFor="login-username">Username</FieldLabel>
          <Input
            id="login-username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            aria-invalid={usernameError ? true : undefined}
            aria-describedby={usernameError ? "login-username-error" : undefined}
            className="h-10"
          />
          <FieldError id="login-username-error">{usernameError}</FieldError>
        </Field>
        <Field data-invalid={passwordError ? true : undefined}>
          <FieldLabel htmlFor="login-password">Password</FieldLabel>
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            required
            aria-invalid={passwordError ? true : undefined}
            aria-describedby={passwordError ? "login-password-error login-password-help" : "login-password-help"}
            className="h-10"
          />
          <FieldError id="login-password-error">{passwordError}</FieldError>
          <FieldDescription id="login-password-help">
            Forgot it? Ask the club advisor to reset it — we never use email.
          </FieldDescription>
        </Field>
      </FieldGroup>
      <Button type="submit" size="lg" className="h-11 text-base" disabled={pending} aria-busy={pending || undefined}>
        {pending ? (
          <>
            <Spinner aria-hidden data-icon="inline-start" />
            Signing in…
          </>
        ) : (
          "Sign in"
        )}
      </Button>
    </form>
  );
}
