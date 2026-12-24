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
import { rewardText } from "@/lib/reward-text";
import { SHOW_COINS } from "@/modules/registry";
import { checkInAction, type CheckInState, type CheckInSuccess } from "../actions";
import { CHECK_IN_CODE_LENGTH } from "../constants";
import { normalizeCheckInCode } from "../service";

const SLOTS = Array.from({ length: CHECK_IN_CODE_LENGTH }, (_, index) => index);

/** Code entry (6 boxes, paste-friendly, `?code=` prefill from the projector QR) and the success celebration. */
export function CheckInForm({ defaultCode = "" }: { defaultCode?: string }) {
  const id = useId();
  const { state, pending, formProps } = useActionForm<CheckInState>(checkInAction, null);
  const [code, setCode] = useState(defaultCode);
  const [dismissed, setDismissed] = useState<CheckInState>(null);
  const celebrated = useRef<CheckInState>(null);
  const success = state?.ok && state !== dismissed ? state.data : null;

  useEffect(() => {
    if (!state?.ok || celebrated.current === state || state.data.alreadyCheckedIn) return;
    celebrated.current = state;
    void celebrate(state.data.badges.length > 0 ? "stars" : "burst");
  }, [state]);

  if (success) {
    return (
      <CheckInDone
        data={success}
        onAgain={() => {
          setDismissed(state);
          setCode("");
        }}
      />
    );
  }

  const error = state && !state.ok ? state : null;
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
          onChange={(value) => setCode(normalizeCheckInCode(value).slice(0, CHECK_IN_CODE_LENGTH))}
          pasteTransformer={(text) => normalizeCheckInCode(text).slice(0, CHECK_IN_CODE_LENGTH)}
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
          Six letters and numbers from the screen at the meeting. Scanning the QR code fills it in for you.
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

function CheckInDone({ data, onAgain }: { data: CheckInSuccess; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const badges = data.badges.map((id) => BADGE_MAP[id]).filter(Boolean);

  return (
    <div role="status" className="grid justify-items-center gap-4 text-center">
      <div aria-hidden className="relative grid size-28 place-items-center rounded-full bg-leaf-soft ring-8 ring-background/60">
        <Emoji name={data.alreadyCheckedIn ? "check-mark" : "party-popper"} size={72} decorative className="motion-safe:animate-pop" />
      </div>
      <div className="space-y-1.5">
        <h2 ref={heading} tabIndex={-1} className="font-display text-3xl font-semibold tracking-tight outline-none">
          {data.alreadyCheckedIn ? "You're already checked in" : "You're checked in!"}
        </h2>
        <p className="text-muted-foreground">
          {data.title} · {data.dateLabel}
        </p>
      </div>
      {!data.alreadyCheckedIn && rewardText(data) && (
        <ul className="flex flex-wrap items-center justify-center gap-2" aria-label="Rewards">
          {data.xp > 0 && (
            <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-grape-soft pr-3.5 pl-1.5 text-sm font-semibold text-grape-ink ring-1 ring-grape/25 ring-inset">
              <Emoji name="glowing-star" size={24} decorative />+{data.xp} XP
            </li>
          )}
          {SHOW_COINS && data.coins > 0 && (
            <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-sun-soft pr-3.5 pl-1.5 text-sm font-semibold text-sun-ink ring-1 ring-sun/45 ring-inset">
              <Emoji name="coin" size={24} decorative />+{data.coins} coins
            </li>
          )}
        </ul>
      )}
      {data.levelUp && (
        <p className="rounded-full bg-grape-soft px-3 py-1 text-sm font-semibold text-grape-ink">Level up! You reached level {data.newLevel}.</p>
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
          <Link href={`/meetings/${data.date}`}>
            Open the meeting page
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
