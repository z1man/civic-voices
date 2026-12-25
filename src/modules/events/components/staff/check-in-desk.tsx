"use client";

import { useId, useRef, useState } from "react";
import { CalendarClock, DoorClosed, DoorOpen, Lock, Ticket } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { WebAddress } from "@/components/shared/web-address";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-server-action";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { Countdown } from "@/modules/meetings/components/countdown";
import { ProjectorView, type ProjectorQr } from "@/modules/meetings/components/projector-view";
import { closeCheckInAction, openCheckInAction } from "../../actions";
import { CHECK_IN_DURATIONS, type CheckInDuration } from "../../constants";
import { BusyButton } from "./form";

export type CheckInDeskProps = {
  eventId: string;
  title: string;
  /** "Sat, Jan 2" */
  day: string;
  serverNow: number;
  open: boolean;
  /** The current or last code. */
  session: { code: string; openedAt: string; closesAt: string; url: string; qr: ProjectorQr } | null;
  /** Null when check-in can open; otherwise what's in the way. */
  blocked: { title: string; text: string } | null;
  present: number;
  expected: number;
  /** "civicvoices.org/hub/events/check-in" */
  typedUrl: string;
};

/**
 * Open check-in for 15, 30 or 60 minutes, then show the code: here, on the projector with a QR code, or as a link.
 * The projector stays mounted after check-in closes, so an open one can say so.
 */
export function CheckInDesk({ eventId, title, day, serverNow, open, session, blocked, present, expected, typedUrl }: CheckInDeskProps) {
  const legend = useId();
  const desk = useRef<HTMLDivElement>(null);
  const [minutes, setMinutes] = useState<CheckInDuration>(15);
  const { pending, run } = useServerAction<{ closesAt: string }>();
  const live = open && session ? session : null;

  return (
    <div
      ref={desk}
      role="group"
      tabIndex={-1}
      aria-label={live ? "Check-in is open" : "Check-in"}
      className={cn(
        "relative grid gap-5 overflow-hidden rounded-2xl p-5 shadow-xs ring-1 outline-none sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center",
        live ? "bg-sun-soft/70 ring-sun/50" : "bg-card ring-foreground/8",
      )}
    >
      {live ? (
        <div className="min-w-0 space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-sun-strong px-2.5 text-xs text-on-sun">
              <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
              Check-in open
            </span>
            <span className="text-sun-ink">
              Closes in <Countdown to={live.closesAt} serverNow={serverNow} format="clock" refreshOnEnd className="font-mono" /> (at {formatClub(live.closesAt, "h:mm a")})
            </span>
          </p>
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Code</p>
            <p translate="no" className="font-mono text-4xl leading-tight font-bold tracking-[0.12em] whitespace-nowrap sm:text-6xl sm:tracking-[0.14em]">
              <span aria-hidden>{live.code}</span>
              <span className="sr-only">{live.code.split("").join(" ")}</span>
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">{present}</span> checked in, {expected} signed up. People enter the code at{" "}
            <span className="font-medium break-words text-foreground"><WebAddress>{typedUrl}</WebAddress></span>
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-4">
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn("grid size-11 shrink-0 place-items-center rounded-xl", blocked ? "bg-muted text-muted-foreground" : "bg-sun-soft text-sun-ink")}
            >
              {blocked ? session ? <Lock className="size-5" /> : <CalendarClock className="size-5" /> : <Ticket className="size-5" />}
            </span>
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">{blocked?.title ?? (session ? "Check-in is closed" : "Ready when you are")}</p>
              <p className="text-sm text-muted-foreground">
                {blocked?.text ??
                  (session
                    ? `It closed at ${formatClub(session.closesAt, "h:mm a")}. Open it again for people who come late: they'll need a new code.`
                    : "People get a short code from the screen and enter it on their own device. Checking in earns XP, and works without a sign-up, too.")}
              </p>
            </div>
          </div>
          {!blocked && (
            <div className="flex flex-wrap items-end gap-3">
              <fieldset disabled={pending}>
                <legend id={legend} className="mb-1.5 text-sm font-medium">
                  Keep it open for
                </legend>
                <div role="radiogroup" aria-labelledby={legend} className="flex w-fit gap-1 rounded-full bg-muted p-1">
                  {CHECK_IN_DURATIONS.map((value) => (
                    <label
                      key={value}
                      className={cn(
                        "relative inline-flex h-9 cursor-pointer items-center rounded-full px-3.5 text-sm font-medium text-muted-foreground hover:text-foreground",
                        "has-[:checked]:bg-background has-[:checked]:text-foreground has-[:checked]:shadow-xs has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${legend}-minutes`}
                        value={value}
                        checked={minutes === value}
                        onChange={() => setMinutes(value)}
                        className="sr-only"
                      />
                      {value} min
                    </label>
                  ))}
                </div>
              </fieldset>
              <BusyButton
                type="button"
                size="lg"
                className="h-11 px-5"
                busy={pending}
                // No toast: the code itself says it, and a toast would cover part of the projector. The button goes away, so focus moves here.
                onClick={() => run(() => openCheckInAction(eventId, minutes), { toastSuccess: false, onSuccess: () => desk.current?.focus() })}
              >
                {!pending && <DoorOpen aria-hidden data-icon="inline-start" />}
                {session ? "Open again" : "Open check-in"}
              </BusyButton>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 empty:hidden lg:flex-col lg:items-stretch">
        {session && (
          <ProjectorView
            canLaunch={!!live}
            title={title}
            dateLabel={day}
            code={session.code}
            openedAt={session.openedAt}
            closesAt={session.closesAt}
            serverNow={serverNow}
            typedUrl={typedUrl}
            qr={session.qr}
            present={present}
          />
        )}
        {live && (
          <>
            <CopyButton value={live.url} label="Copy check-in link" size="lg" className="h-11" toastMessage="Check-in link copied." />
            <ConfirmDialog
              title="Close check-in now?"
              description="The code stops working right away. You can still mark people present by hand."
              confirmLabel="Close check-in"
              onConfirm={() => closeCheckInAction(eventId)}
              trigger={
                <Button type="button" variant="outline" size="lg" className="h-11">
                  <DoorClosed aria-hidden data-icon="inline-start" />
                  Close check-in
                </Button>
              }
            />
          </>
        )}
      </div>
    </div>
  );
}
