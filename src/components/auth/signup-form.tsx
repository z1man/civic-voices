"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { AvatarPicker } from "@/components/shared/avatar-picker";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { CLUB } from "@/config/club";
import { signUpWithInviteAction } from "@/lib/auth/actions";
import { DEFAULT_AVATAR, type AvatarConfig } from "@/lib/auth/types";
import { DISPLAY_NAME_MAX, GRADES, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from "@/lib/auth/validation";
import { FormSection } from "./auth-card";
import { PasswordInput } from "./password-input";
import { useActionForm } from "./use-action-form";

/** Invite-code sign-up. The server re-validates everything (`signUpWithInviteAction`). */
export function SignupForm({ initialCode }: { initialCode?: string }) {
  const { state, pending, formProps } = useActionForm(signUpWithInviteAction, null);
  const [grade, setGrade] = useState("none");
  const [displayName, setDisplayName] = useState("");
  const [avatar, setAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const isAdult = grade === "";

  const err = (field: string) => getFieldError(state, field);
  const invalid = (field: string) => (err(field) ? true : undefined);
  const describedBy = (field: string, help?: string) => [err(field) ? `su-${field}-error` : null, help].filter(Boolean).join(" ") || undefined;

  return (
    <form {...formProps} noValidate className="flex flex-col gap-8">
      <input type="hidden" name="avatarEmoji" value={avatar.emoji} />
      <input type="hidden" name="avatarColor" value={avatar.color} />
      <FormMessage result={state} />

      <FormSection number="01" title="Your invite">
        <Field data-invalid={invalid("inviteCode")}>
          <FieldLabel htmlFor="su-inviteCode">Invite code</FieldLabel>
          <Input
            id="su-inviteCode"
            name="inviteCode"
            defaultValue={initialCode}
            placeholder="CIVIC-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            aria-invalid={invalid("inviteCode")}
            aria-describedby={describedBy("inviteCode", "su-inviteCode-help")}
            className="h-10 font-mono tracking-wider uppercase"
          />
          <FieldError id="su-inviteCode-error">{err("inviteCode")}</FieldError>
          <FieldDescription id="su-inviteCode-help">You get it from {CLUB.advisor.name}, the club&apos;s advisor. Joining is invite-only.</FieldDescription>
        </Field>
      </FormSection>

      <FormSection number="02" title="About you">
        <FieldGroup className="gap-5">
          <Field data-invalid={invalid("displayName")}>
            <FieldLabel htmlFor="su-displayName">Display name</FieldLabel>
            <Input
              id="su-displayName"
              name="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Maya R."
              autoComplete="nickname"
              maxLength={DISPLAY_NAME_MAX}
              required
              aria-invalid={invalid("displayName")}
              aria-describedby={describedBy("displayName", "su-displayName-help")}
              className="h-10"
            />
            <FieldError id="su-displayName-error">{err("displayName")}</FieldError>
            <FieldDescription id="su-displayName-help">
              Tip: first name + last initial. Other members see this — no full names, emails, or phone numbers.
            </FieldDescription>
          </Field>

          <Field data-invalid={invalid("username")}>
            <FieldLabel htmlFor="su-username">Username</FieldLabel>
            <Input
              id="su-username"
              name="username"
              placeholder="e.g. maya_r"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              minLength={USERNAME_MIN}
              maxLength={USERNAME_MAX}
              required
              aria-invalid={invalid("username")}
              aria-describedby={describedBy("username", "su-username-help")}
              className="h-10"
            />
            <FieldError id="su-username-error">{err("username")}</FieldError>
            <FieldDescription id="su-username-help">
              {USERNAME_MIN}–{USERNAME_MAX} lowercase letters, numbers, or underscores. You&apos;ll use it to sign in.
            </FieldDescription>
          </Field>

          <Field data-invalid={invalid("password")}>
            <FieldLabel htmlFor="su-password">Password</FieldLabel>
            <PasswordInput
              id="su-password"
              name="password"
              autoComplete="new-password"
              minLength={PASSWORD_MIN}
              required
              aria-invalid={invalid("password")}
              aria-describedby={describedBy("password", "su-password-help")}
              className="h-10"
            />
            <FieldError id="su-password-error">{err("password")}</FieldError>
            <FieldDescription id="su-password-help">
              At least {PASSWORD_MIN} characters. A short phrase like &ldquo;purple otter debate&rdquo; is easy to remember.
            </FieldDescription>
          </Field>

          <Collapsible className="rounded-xl border bg-muted/30">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="group/trigger flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <UserAvatar avatar={avatar} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">Pick your avatar</span>
                  <span className="block text-xs text-muted-foreground">Optional — you can change it any time.</span>
                </span>
                <ChevronDown aria-hidden className="size-4 text-muted-foreground transition-transform group-data-[state=open]/trigger:rotate-180" />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="px-3 pb-3">
              <AvatarPicker value={avatar} onValueChange={setAvatar} emojiName={null} colorName={null} previewName={displayName.trim() || undefined} />
            </CollapsibleContent>
          </Collapsible>
        </FieldGroup>
      </FormSection>

      <FormSection number="03" title="A quick safety check">
        <FieldGroup className="gap-5">
          <Field data-invalid={invalid("grade")}>
            <FieldLabel htmlFor="su-grade">Grade</FieldLabel>
            <NativeSelect
              id="su-grade"
              name="grade"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              required
              aria-invalid={invalid("grade")}
              aria-describedby={describedBy("grade")}
              className="w-full [&_select]:h-10"
            >
              <NativeSelectOption value="none" disabled>
                Choose your grade…
              </NativeSelectOption>
              {GRADES.map((g) => (
                <NativeSelectOption key={g} value={String(g)}>
                  Grade {g}
                </NativeSelectOption>
              ))}
              <NativeSelectOption value="">Adult / alumni</NativeSelectOption>
            </NativeSelect>
            <FieldError id="su-grade-error">{err("grade")}</FieldError>
          </Field>

          {!isAdult ? (
            <FieldSet data-invalid={invalid("ageBand")} aria-describedby={describedBy("ageBand", "su-age-help")}>
              <FieldLegend variant="label">Are you 13 or older?</FieldLegend>
              <RadioGroup name="ageBand" className="grid gap-2 sm:grid-cols-2" aria-invalid={invalid("ageBand")}>
                <FieldLabel htmlFor="su-age-teen" className="w-full">
                  <Field orientation="horizontal">
                    <RadioGroupItem id="su-age-teen" value="teen" />
                    <FieldContent>
                      <span className="font-medium">Yes, I&apos;m 13 or older</span>
                    </FieldContent>
                  </Field>
                </FieldLabel>
                <FieldLabel htmlFor="su-age-under13" className="w-full">
                  <Field orientation="horizontal">
                    <RadioGroupItem id="su-age-under13" value="under13" />
                    <FieldContent>
                      <span className="font-medium">No, I&apos;m 12 or younger</span>
                    </FieldContent>
                  </Field>
                </FieldLabel>
              </RadioGroup>
              <FieldError id="su-ageBand-error">{err("ageBand")}</FieldError>
              <div id="su-age-help" className="flex gap-3 rounded-lg bg-sky-soft px-3.5 py-3 text-sm text-sky-ink">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
                <p>
                  We ask to keep younger members safe. If you&apos;re 12 or younger, you can start learning and playing right
                  away — the advisor just confirms a parent or guardian is okay with it before you post in the forum or Q&amp;A.
                </p>
              </div>
            </FieldSet>
          ) : null}

          <Field orientation="horizontal" data-invalid={invalid("agreeGuidelines")} className="items-start">
            <Checkbox
              id="su-agree"
              name="agreeGuidelines"
              required
              aria-invalid={invalid("agreeGuidelines")}
              aria-describedby={describedBy("agreeGuidelines")}
              className="mt-0.5"
            />
            <FieldContent>
              <FieldLabel htmlFor="su-agree" className="font-normal leading-snug">
                <span>
                  I&apos;ll follow the{" "}
                  <Link href="/guidelines" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-4">
                    community guidelines
                  </Link>{" "}
                  and have read the{" "}
                  <Link href="/privacy" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-4">
                    privacy notice
                  </Link>
                  .
                </span>
              </FieldLabel>
              <FieldError id="su-agreeGuidelines-error">{err("agreeGuidelines")}</FieldError>
            </FieldContent>
          </Field>
        </FieldGroup>
      </FormSection>

      <Button type="submit" size="lg" className="h-11 text-base" disabled={pending} aria-busy={pending || undefined}>
        {pending ? (
          <>
            <Spinner aria-hidden data-icon="inline-start" />
            Creating your account…
          </>
        ) : (
          "Join Civic Voices"
        )}
      </Button>
    </form>
  );
}
