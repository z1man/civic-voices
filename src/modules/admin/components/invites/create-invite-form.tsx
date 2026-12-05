"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, Plus, Printer } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { ROLE_LABELS } from "@/lib/auth/types";
import { cn } from "@/lib/utils";
import { createInviteAction } from "../../actions";
import { expiryLabel, INVITE_EXPIRY_OPTIONS, INVITE_ROLE_OPTIONS, ROLE_DESCRIPTIONS, type CreatedInvite, type InviteRoleOption } from "../../service";
import { CopyButton } from "../copy-button";

const USE_PRESETS = [1, 5, 10, 30];

const ROLE_TITLES: Record<InviteRoleOption, string> = {
  member: "Student member",
  leader: ROLE_LABELS.leader,
  alumni: ROLE_LABELS.alumni,
  guest: "Guest (parent or speaker)",
};

function InviteReady({ invite, onAnother }: { invite: CreatedInvite; onAnother: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const expiresAt = invite.expiresAt ? new Date(invite.expiresAt) : null;
  const uses = invite.maxUses === 1 ? "single use" : `up to ${invite.maxUses} people`;

  return (
    <div className="animate-pop grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-leaf-soft">
            <CircleCheck className="size-5 text-leaf-ink" />
          </span>
          <div role="status" aria-live="polite">
            <h3 ref={headingRef} tabIndex={-1} className="font-display text-xl font-semibold tracking-tight outline-none">
              Invite ready
            </h3>
            <p className="text-sm text-muted-foreground">
              {ROLE_LABELS[invite.role]} invite · {uses} · {expiryLabel(expiresAt).toLowerCase()}
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={onAnother}>
          <Plus aria-hidden data-icon="inline-start" />
          Create another
        </Button>
      </div>

      <div className="grid gap-4 rounded-xl bg-muted/50 p-4 ring-1 ring-foreground/8 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Invite code</p>
            <p translate="no" className="font-mono text-2xl font-semibold tracking-[0.08em] break-all text-foreground select-all sm:text-3xl">
              {invite.code}
            </p>
          </div>
          <CopyButton value={invite.code} label="Copy code" toastMessage="Invite code copied." />
        </div>
        <div className="grid gap-1.5">
          <p className="text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Sign-up link</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <p translate="no" className="min-w-0 flex-1 truncate rounded-md bg-card px-3 py-2 font-mono text-sm ring-1 ring-foreground/10">
              {invite.url}
            </p>
            <CopyButton value={invite.url} label="Copy link" toastMessage="Sign-up link copied." />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button asChild size="lg">
          <Link href={`/admin/invites/${invite.id}/card`}>
            <Printer aria-hidden data-icon="inline-start" />
            Print invite card
          </Link>
        </Button>
        <p className="max-w-md text-sm text-muted-foreground">
          The card has a QR code that opens the sign-up page with this code already filled in.
        </p>
      </div>
    </div>
  );
}

function InviteForm({ disabled, autoFocus, onAnother }: { disabled: boolean; autoFocus: boolean; onAnother: () => void }) {
  const { state, pending, formProps } = useActionForm(createInviteAction, null);
  const [role, setRole] = useState<InviteRoleOption>("member");
  const [maxUses, setMaxUses] = useState("1");
  const firstRadio = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (autoFocus) firstRadio.current?.focus();
  }, [autoFocus]);

  if (state?.ok) return <InviteReady invite={state.data} onAnother={onAnother} />;

  const usesError = getFieldError(state, "maxUses");
  const noteError = getFieldError(state, "note");

  return (
    <form {...formProps} noValidate className="grid gap-6">
      <input type="hidden" name="role" value={role} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-8">
        <fieldset className="grid min-w-0 gap-2.5">
          <legend className="mb-2.5 text-sm font-semibold">Who is it for?</legend>
          <RadioGroup value={role} onValueChange={(value) => setRole(value as InviteRoleOption)} className="gap-2">
            {INVITE_ROLE_OPTIONS.map((option, index) => (
              <Label
                key={option}
                htmlFor={`${id}-${option}`}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card px-3.5 py-3 font-normal transition-colors",
                  "hover:bg-muted/60 has-data-checked:border-primary/40 has-data-checked:bg-primary/6",
                )}
              >
                <RadioGroupItem ref={index === 0 ? firstRadio : undefined} id={`${id}-${option}`} value={option} className="mt-0.5" />
                <span className="grid gap-0.5">
                  <span className="text-sm font-semibold">{ROLE_TITLES[option]}</span>
                  <span className="text-sm text-muted-foreground">{ROLE_DESCRIPTIONS[option]}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        </fieldset>

        <div className="grid min-w-0 content-start gap-5">
          <Field data-invalid={usesError ? true : undefined}>
            <FieldLabel htmlFor={`${id}-uses`}>How many people can use it?</FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id={`${id}-uses`}
                name="maxUses"
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                value={maxUses}
                onChange={(event) => setMaxUses(event.target.value)}
                aria-invalid={usesError ? true : undefined}
                aria-describedby={`${id}-uses-help${usesError ? ` ${id}-uses-error` : ""}`}
                className="h-10 w-24 bg-card tabular-nums"
              />
              <div className="flex flex-wrap gap-1" role="group" aria-label="Quick picks for the number of uses">
                {USE_PRESETS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={maxUses === String(preset) ? "secondary" : "ghost"}
                    aria-pressed={maxUses === String(preset)}
                    onClick={() => setMaxUses(String(preset))}
                    className="h-10 min-w-10 tabular-nums"
                  >
                    {preset}
                  </Button>
                ))}
              </div>
            </div>
            <FieldDescription id={`${id}-uses-help`}>Use 1 for a single student, or more to share one code with a group.</FieldDescription>
            <FieldError id={`${id}-uses-error`}>{usesError}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor={`${id}-expires`}>Expires after</FieldLabel>
            <NativeSelect id={`${id}-expires`} name="expires" defaultValue="30" className="w-full bg-card [&_select]:h-10">
              {INVITE_EXPIRY_OPTIONS.map((option) => (
                <NativeSelectOption key={option.value} value={option.value}>
                  {option.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>

          <Field data-invalid={noteError ? true : undefined}>
            <FieldLabel htmlFor={`${id}-note`}>
              Private note <span className="font-normal text-muted-foreground">(optional)</span>
            </FieldLabel>
            <Input
              id={`${id}-note`}
              name="note"
              maxLength={200}
              placeholder="e.g. Spring cohort"
              autoComplete="off"
              aria-invalid={noteError ? true : undefined}
              aria-describedby={`${id}-note-help${noteError ? ` ${id}-note-error` : ""}`}
              className="h-10 bg-card"
            />
            <FieldDescription id={`${id}-note-help`}>Only advisors see this — it helps you remember who the code was for.</FieldDescription>
            <FieldError id={`${id}-note-error`}>{noteError}</FieldError>
          </Field>
        </div>
      </div>

      <FormMessage result={state && !usesError && !noteError ? state : null} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending || disabled} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Plus aria-hidden data-icon="inline-start" />}
          {pending ? "Creating…" : "Create invite"}
        </Button>
        {disabled && (
          <p className="text-sm text-muted-foreground">
            Sign-ups are paused —{" "}
            <Link href="/admin/settings" className="font-medium text-primary underline-offset-4 hover:underline">
              reopen them in Settings
            </Link>{" "}
            first.
          </p>
        )}
      </div>
    </form>
  );
}

/**
 * Create-invite panel: the form, then (once) the new code + sign-up link with copy buttons and a
 * link to the printable card. "Create another" starts a fresh form.
 */
export function CreateInvite({ registrationOpen }: { registrationOpen: boolean }) {
  const [round, setRound] = useState(0);
  return <InviteForm key={round} disabled={!registrationOpen} autoFocus={round > 0} onAnother={() => setRound((r) => r + 1)} />;
}
