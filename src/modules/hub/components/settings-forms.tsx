"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { AvatarPicker } from "@/components/shared/avatar-picker";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { useUnsavedChanges } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { tryAction } from "@/lib/actions";
import type { AvatarConfig } from "@/lib/auth/types";
import { DISPLAY_NAME_MAX } from "@/lib/auth/validation";
import { setLeaderboardOptInAction, updateProfileAction } from "../actions";

const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
const sameAvatar = (a: AvatarConfig, b: AvatarConfig) => a.emoji === b.emoji && a.color === b.color;

/**
 * Display name + generated avatar. The server re-validates everything (`updateProfileAction`:
 * sign-up name rules + word filter). Success is announced with a toast; errors stay inline.
 */
export function ProfileForm({ displayName, avatar }: { displayName: string; avatar: AvatarConfig }) {
  const { state, pending, formProps } = useActionForm(updateProfileAction, null);
  const [name, setName] = useState(displayName);
  const [pick, setPick] = useState<AvatarConfig>(avatar);
  // When the saved profile changes (after a save + revalidation), make it the new baseline.
  const [saved, setSaved] = useState({ displayName, avatar });
  if (saved.displayName !== displayName || !sameAvatar(saved.avatar, avatar)) {
    setSaved({ displayName, avatar });
    setName(displayName);
    setPick(avatar);
  }

  useEffect(() => {
    if (state?.ok) toast.success(state.message ?? "Saved!");
  }, [state]);

  const dirty = normalize(name) !== saved.displayName || !sameAvatar(pick, saved.avatar);
  useUnsavedChanges(dirty && !pending);
  const nameError = getFieldError(state, "displayName");
  const avatarError = getFieldError(state, "avatar");
  const errorState = state && !state.ok ? state : null;

  function undo() {
    setName(saved.displayName);
    setPick(saved.avatar);
  }

  return (
    <form {...formProps} noValidate className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      <div className="space-y-7 p-5 sm:p-6">
        <FormMessage result={errorState} />
        <Field data-invalid={nameError ? true : undefined}>
          <FieldLabel htmlFor="profile-displayName">Display name</FieldLabel>
          <Input
            id="profile-displayName"
            name="displayName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="nickname"
            maxLength={DISPLAY_NAME_MAX}
            required
            aria-invalid={nameError ? true : undefined}
            aria-describedby={[nameError ? "profile-displayName-error" : null, "profile-displayName-help"].filter(Boolean).join(" ")}
            className="h-10 max-w-md"
          />
          <FieldError id="profile-displayName-error">{nameError}</FieldError>
          <FieldDescription id="profile-displayName-help">
            Tip: first name + last initial, like &ldquo;Maya R.&rdquo; Everyone in the club sees it — no full names, emails, or
            phone numbers.
          </FieldDescription>
        </Field>

        <FieldSet id="avatar" className="scroll-mt-24 gap-3" data-invalid={avatarError ? true : undefined}>
          <FieldLegend variant="label" className="mb-0">
            Avatar
          </FieldLegend>
          <FieldDescription className="-mt-1">Pick an animal and a color. We never use photos.</FieldDescription>
          <AvatarPicker value={pick} onValueChange={setPick} previewName={normalize(name) || saved.displayName} disabled={pending} />
          <FieldError>{avatarError}</FieldError>
        </FieldSet>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 bg-muted/40 px-5 py-3 sm:px-6">
        <p aria-live="polite" className="mr-auto text-sm text-muted-foreground">
          {dirty ? "You have unsaved changes." : ""}
        </p>
        <Button type="button" variant="ghost" onClick={undo} disabled={!dirty || pending}>
          Undo
        </Button>
        <Button type="submit" disabled={!dirty || pending} aria-busy={pending || undefined}>
          {pending ? (
            <>
              <Spinner aria-hidden data-icon="inline-start" />
              Saving…
            </>
          ) : (
            "Save profile"
          )}
        </Button>
      </div>
    </form>
  );
}

export type LeaderboardSettingProps = {
  optIn: boolean;
  /** Club-wide switch set by the advisor. */
  enabled: boolean;
  /** Guests never appear on leaderboards. */
  canEarn: boolean;
};

/** Opt in/out of members-only leaderboards (default off). Saves immediately. */
export function LeaderboardSetting({ optIn, enabled, canEarn }: LeaderboardSettingProps) {
  const [checked, setChecked] = useState(optIn);
  const [serverValue, setServerValue] = useState(optIn);
  if (serverValue !== optIn) {
    setServerValue(optIn);
    setChecked(optIn);
  }
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState("");

  function onCheckedChange(next: boolean) {
    const previous = checked;
    setChecked(next);
    startTransition(async () => {
      const result = await tryAction(setLeaderboardOptInAction(next));
      if (!result.ok) {
        setChecked(previous);
        toast.error(result.error);
        return;
      }
      setStatus(result.message ?? "");
    });
  }

  return (
    <div className="space-y-3">
      <Field orientation="horizontal" className="items-start justify-between gap-6">
        <FieldContent>
          <FieldLabel htmlFor="leaderboard-opt-in" className="text-[0.9375rem]">
            Show me on club leaderboards
          </FieldLabel>
          <FieldDescription id="leaderboard-opt-in-help">
            Off unless you turn it on. After a live quiz, the podium shows the best three of the players who turned this on, with
            their display name, username, and points. Everyone in the room sees it. Your level and history always stay private.
          </FieldDescription>
        </FieldContent>
        <Switch
          id="leaderboard-opt-in"
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={!canEarn || pending}
          aria-describedby="leaderboard-opt-in-help"
          className="mt-1"
        />
      </Field>
      {!canEarn ? (
        <p className="rounded-lg bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
          Guests don&apos;t appear on leaderboards, so there&apos;s nothing to change here.
        </p>
      ) : !enabled ? (
        <p className="rounded-lg bg-sun-soft px-3.5 py-2.5 text-sm text-sun-ink">
          Leaderboards are paused for the whole club right now — your choice applies when they&apos;re back.
        </p>
      ) : null}
      <p aria-live="polite" role="status" className="sr-only">
        {status}
      </p>
    </div>
  );
}
