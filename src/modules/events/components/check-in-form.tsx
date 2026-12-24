"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Ticket } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { celebrate } from "@/components/shared/celebrate";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Spinner } from "@/components/ui/spinner";
import { BADGE_MAP } from "@/lib/badges/catalog";
import { normalizeShortCode } from "@/lib/codes";
import { checkInAction, type CheckInState, type CheckInSuccess } from "../actions";
import { CHECK_IN_CODE_LENGTH } from "../constants";
import { memberHref } from "../service";

const SLOTS = Array.from({ length: CHECK_IN_CODE_LENGTH }, (_, index) => index);

/** Six boxes for the code (paste-friendly, filled in by the projector's QR code) and a clear confirmation. */
export function CheckInForm({ defaultCode = "" }: { defaultCode?: string }) {
  const id = useId();
  const { state, pending, formProps } = useActionForm<CheckInState>(checkInAction, null);
  const [code, setCode] = useState(defaultCode);
  const [dismissed, setDismissed] = useState<CheckInState>(null);
  const celebrated = useRef<CheckInState>(null);
  const done = state?.ok && state !== dismissed ? state.data : null;

  useEffect(() => {
    if (!state?.ok || celebrated.current === state || state.data.already) return;
    celebrated.current = state;
    void celebrate(state.data.badges.length > 0 ? "stars" : "burst");
  }, [state]);

  if (done) {
    return (
      <CheckedIn
        data={done}
        onAgain={() => {
          setDismissed(state);
          setCode("");
        }}
      />
    );
  }

  const error = state && !state.ok ? state : null;
  const clean = (value: string) => normalizeShortCode(value).slice(0, CHECK_IN_CODE_LENGTH);
  return (
    <form {...formProps} className="grid justify-items-center gap-5 text-center" noValidate>
      <div className="grid justify-items-center gap-2.5">
        <label htmlFor={`${id}-code`} className="text-sm font-semibold">
          Check-in code
        </label>
        <InputOTP
          id={`${id}-code`}
          name="code"
          maxLength={CHECK_IN_CODE_LENGTH}
          value={code}
          onChange={(value) => setCode(clean(value))}
          pasteTransformer={clean}
          pattern="^[A-Za-z0-9]*$"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoFocus={!defaultCode}
          disabled={pending}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          containerClassName="justify-center"
        >
          <InputOTPGroup className="gap-1.5 sm:gap-2">
            {SLOTS.map((index) => (
              <InputOTPSlot
                key={index}
                index={index}
                className="size-12 rounded-lg border bg-card font-mono text-2xl font-semibold uppercase shadow-xs first:rounded-lg last:rounded-lg sm:size-14 sm:text-[1.75rem]"
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
        <p id={`${id}-hint`} className="max-w-xs text-sm text-muted-foreground">
          Six letters and numbers from the screen at the event.
        </p>
      </div>
      <FormMessage result={error} className="w-full max-w-sm text-left" />
      <Button type="submit" size="lg" className="h-11 min-w-44 px-5" disabled={pending || code.length < CHECK_IN_CODE_LENGTH} aria-busy={pending || undefined}>
        {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Ticket aria-hidden data-icon="inline-start" />}
        {pending ? "Checking in…" : "Check in"}
      </Button>
    </form>
  );
}

function CheckedIn({ data, onAgain }: { data: CheckInSuccess; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const badges = data.badges.map((badge) => BADGE_MAP[badge]).filter(Boolean);

  return (
    <div role="status" className="grid justify-items-center gap-4 text-center">
      <div aria-hidden className="relative grid size-28 place-items-center rounded-full bg-leaf-soft ring-8 ring-background/60">
        <Emoji name={data.already ? "check-mark" : "party-popper"} size={72} decorative className="motion-safe:animate-pop" />
      </div>
      <div className="space-y-1.5">
        <h2 ref={heading} tabIndex={-1} className="font-display text-3xl font-semibold tracking-tight outline-none">
          {data.already ? "You're already checked in" : "You're checked in"}
        </h2>
        <p className="font-medium">{data.title}</p>
        <p className="text-sm text-muted-foreground">{data.when}</p>
      </div>
      {data.xp > 0 && (
        <p className="inline-flex h-9 items-center gap-1.5 rounded-full bg-grape-soft pr-3.5 pl-1.5 text-sm font-semibold text-grape-ink ring-1 ring-grape/25 ring-inset">
          <Emoji name="glowing-star" size={24} decorative />+{data.xp} XP
          {data.levelUp && ` · Level ${data.newLevel}`}
        </p>
      )}
      {badges.length > 0 && (
        <ul className="grid w-full max-w-sm gap-2" aria-label="New badges">
          {badges.map((badge) => (
            <li key={badge.id} className="flex items-center gap-3 rounded-xl bg-card px-4 py-3 text-left shadow-xs ring-1 ring-foreground/8">
              <Emoji name={badge.emoji} size={36} decorative />
              <span>
                <span className="block text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">New badge</span>
                <span className="font-display text-lg font-semibold">{badge.name}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button asChild size="lg">
          <Link href={memberHref(data.slug)}>
            Open the event page
            <ArrowRight aria-hidden data-icon="inline-end" />
          </Link>
        </Button>
        <Button type="button" size="lg" variant="outline" onClick={onAgain}>
          Enter another code
        </Button>
      </div>
    </div>
  );
}
