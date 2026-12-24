"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarPlus, CircleCheck, Hourglass } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { cancelSignUpAction, signUpAction } from "../actions";
import type { SignUpState } from "../service";
import { spotsLabel, spotsLeft } from "../service";

type Standing = {
  status: "registered" | "waitlisted" | null;
  position: number | null;
  registered: number;
  waiting: number;
};

export type SignUpPanelProps = {
  eventId: string;
  state: SignUpState;
  capacity: number | null;
  standing: Standing;
  /** The viewer's helper roles, which are given back with the spot. */
  helping: string[];
  /** "Saturday, January 23" */
  day: string;
  /** "Sign-ups close on Thu, Jan 21 at 8:00 PM." */
  closes: string | null;
  calendarHref: string;
  /** Guests can read but not sign up. */
  canTakePart: boolean;
};

/** Why nobody can sign up anymore. */
const CLOSED: Partial<Record<SignUpState, string>> = {
  draft: "Sign-ups open when the event is published.",
  cancelled: "Sign-ups are closed because the event is cancelled.",
  closed: "Sign-ups are closed. If you'd still like to come, ask a club leader.",
  started: "The event has started, so sign-ups are closed.",
  ended: "This event is over.",
};

/**
 * Spots left and the one button that matters: sign up, join the waitlist, or cancel. The server answers with the
 * exact standing, which replaces what's on screen, is read out, and receives focus, so people always know where
 * they stand. Counts are anonymous.
 */
export function SignUpPanel({ eventId, state, capacity, standing: initial, helping, day, closes, calendarHref, canTakePart }: SignUpPanelProps) {
  const { pending, run } = useServerAction<Standing>();
  // The server's answer wins until the page brings newer numbers.
  const [answer, setAnswer] = useState<{ basis: Standing; standing: Standing } | null>(null);
  const standing = answer && sameStanding(answer.basis, initial) ? answer.standing : initial;
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [moveFocus, setMoveFocus] = useState(false);

  useEffect(() => {
    if (!moveFocus) return;
    // The button that was pressed is gone; put focus on the new standing instead of losing it.
    statusRef.current?.focus();
    const timer = window.setTimeout(() => setMoveFocus(false), 0);
    return () => window.clearTimeout(timer);
  }, [moveFocus]);

  const settle = (next: Standing) => {
    setAnswer({ basis: initial, standing: next });
    setMoveFocus(true);
  };

  const left = spotsLeft(capacity, standing.registered);
  const taken = capacity ? Math.min(100, Math.round((standing.registered / capacity) * 100)) : 0;
  const changeable = state === "open" || state === "waitlist" || state === "full" || state === "closed";
  const signedUp = `${plural(standing.registered, "person", "people")} signed up${changeable && standing.waiting > 0 ? ` · ${standing.waiting} waiting` : ""}`;
  // Numbers may have changed since the page was built, so the label follows them.
  const joinState = state === "open" || state === "waitlist" || state === "full" ? (left === 0 ? (state === "full" ? "full" : "waitlist") : "open") : state;

  return (
    <div className="grid gap-4">
      {changeable ? (
        <div className="grid gap-2">
          <p className="font-semibold">{spotsLabel(capacity, left)}</p>
          {capacity !== null && (
            <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none", left === 0 ? "bg-coral" : "bg-primary")}
                style={{ width: `${taken}%` }}
              />
            </div>
          )}
          {(standing.registered > 0 || standing.waiting > 0) && <p className="text-sm text-muted-foreground tabular-nums">{signedUp}</p>}
        </div>
      ) : (
        state !== "draft" && standing.registered > 0 && <p className="font-semibold tabular-nums">{signedUp}</p>
      )}

      <div aria-live="polite">
        {standing.status === "registered" && state !== "ended" && state !== "cancelled" && (
          <div className="flex items-start gap-3 rounded-xl bg-leaf-soft px-4 py-3.5 ring-1 ring-leaf/30 ring-inset">
            <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-leaf-ink" />
            <div className="min-w-0">
              <p ref={statusRef} tabIndex={-1} className="font-semibold outline-none">
                You have a spot
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">See you on {day}.</p>
            </div>
          </div>
        )}
        {standing.status === "waitlisted" && changeable && (
          <div className="flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3.5 ring-1 ring-sun/50 ring-inset">
            <Hourglass aria-hidden className="mt-0.5 size-5 shrink-0 text-sun-ink" />
            <div className="min-w-0">
              <p ref={statusRef} tabIndex={-1} className="font-semibold outline-none">
                You&apos;re number {standing.position} on the waitlist
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">When a spot opens up, it goes to the first person in line. You&apos;ll get a notification if it&apos;s yours.</p>
            </div>
          </div>
        )}
        {!standing.status && answer && (
          <p ref={statusRef} tabIndex={-1} className="text-sm text-muted-foreground outline-none">
            You&apos;re not signed up.
          </p>
        )}
      </div>

      {standing.status && changeable ? (
        <div className="flex flex-wrap gap-2">
          {standing.status === "registered" && (
            <Button asChild variant="outline" className="h-10 flex-1">
              <a href={calendarHref} download>
                <CalendarPlus aria-hidden data-icon="inline-start" />
                Add to calendar
              </a>
            </Button>
          )}
          <ConfirmDialog
            title={standing.status === "registered" ? "Cancel your spot?" : "Leave the waitlist?"}
            description={givingUp(standing, helping, state === "closed")}
            confirmLabel={standing.status === "registered" ? "Cancel my spot" : "Leave the waitlist"}
            cancelLabel={standing.status === "registered" ? "Keep my spot" : "Stay on it"}
            onConfirm={async () => {
              const result = await cancelSignUpAction(eventId);
              if (result.ok) settle(result.data);
              return result;
            }}
            trigger={
              <Button type="button" variant="ghost" className="h-10 flex-1 text-muted-foreground">
                {standing.status === "registered" ? "Cancel my spot" : "Leave the waitlist"}
              </Button>
            }
          />
        </div>
      ) : !canTakePart ? (
        <p className="text-sm text-muted-foreground">Guests can read about events. Signing up is for club members.</p>
      ) : joinState === "open" || joinState === "waitlist" ? (
        <div className="grid gap-2.5">
          <Button
            type="button"
            size="lg"
            className="h-12 w-full text-base"
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={() => run(() => signUpAction(eventId), { onSuccess: settle })}
          >
            {pending && <Spinner aria-hidden data-icon="inline-start" />}
            {joinState === "open" ? "Sign up" : "Join the waitlist"}
          </Button>
          <p className="text-sm text-muted-foreground">
            {joinState === "waitlist" ? "Every spot is taken. If someone cancels, the first person in line gets it. " : ""}
            {closes}
          </p>
        </div>
      ) : joinState === "full" ? (
        <p className="text-sm text-muted-foreground">Every spot is taken, and this event doesn&apos;t have a waitlist.</p>
      ) : standing.status && state === "cancelled" ? (
        <p className="text-sm text-muted-foreground">
          You {standing.status === "registered" ? "had a spot" : "were on the waitlist"}. There&apos;s nothing you need to do. If the event is back on, you&apos;ll get a notification and keep your{" "}
          {standing.status === "registered" ? "spot" : "place in line"}.
        </p>
      ) : standing.status === "waitlisted" ? (
        <p className="text-sm text-muted-foreground">You were on the waitlist, and no spot opened up this time.</p>
      ) : (
        standing.status === null && <p className="text-sm text-muted-foreground">{CLOSED[joinState]}</p>
      )}
    </div>
  );
}

/** What cancelling means right now. Once sign-ups are closed there is no way back, so say that before it's too late. */
function givingUp(standing: Standing, helping: string[], closed: boolean): string {
  if (standing.status === "waitlisted") {
    return `You'll lose your place in line. ${closed ? "Sign-ups are closed, so you can't join again." : "If you join again later, you'll be at the back."}`;
  }
  return [
    standing.waiting > 0 ? "Your spot goes to the first person on the waitlist right away." : closed ? "" : "Someone else can take your spot right away.",
    helping.length > 0 ? `You'll also give back your helper role: ${helping.join(", ")}.` : "",
    closed ? "Sign-ups are closed, so you can't get your spot back." : "If you sign up again later, you'll be at the back of the line.",
  ]
    .filter(Boolean)
    .join(" ");
}

function sameStanding(a: Standing, b: Standing): boolean {
  return a.status === b.status && a.position === b.position && a.registered === b.registered && a.waiting === b.waiting;
}
