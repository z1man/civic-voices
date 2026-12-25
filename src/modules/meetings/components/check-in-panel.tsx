"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, DoorClosed, DoorOpen, Lock, Ticket } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { WebAddress } from "@/components/shared/web-address";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { tryAction } from "@/lib/actions";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CopyButton } from "@/modules/admin/components/copy-button";
import { closeCheckInAction, openCheckInAction } from "../actions";
import { CHECK_IN_DURATIONS, type CheckInDuration } from "../constants";
import { Countdown } from "./countdown";
import { ProjectorView, type ProjectorQr } from "./projector-view";

export type CheckInPanelProps = {
  meetingId: string;
  title: string;
  dateLabel: string;
  serverNow: number;
  open: boolean;
  /** Current/last code (staff only). */
  code: string | null;
  openedAt: string | null;
  closesAt: string | null;
  canOpen: boolean;
  /** Why check-in can't open (shown instead of the controls). */
  blockedReason: string | null;
  cancelled: boolean;
  present: number;
  active: number;
  typedUrl: string;
  checkInUrl: string | null;
  qr: ProjectorQr | null;
};

/**
 * Staff check-in controls: open for 15/30/60 minutes, the live code, projector view, copy link, close.
 * The projector stays mounted at the same spot when check-in closes, so an open projector can say so.
 */
export function CheckInPanel(props: CheckInPanelProps) {
  const { meetingId, open, code, openedAt, closesAt, canOpen, blockedReason, present, active, serverNow } = props;
  const router = useRouter();
  const labelId = useId();
  const [minutes, setMinutes] = useState<CheckInDuration>(15);
  const [pending, startTransition] = useTransition();
  const hadCheckIn = !!(code && openedAt && closesAt);
  const showCode = open && code && closesAt;

  function openNow() {
    startTransition(async () => {
      const result = await tryAction(openCheckInAction(meetingId, minutes));
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message ?? "Check-in is open.");
      router.refresh();
    });
  }

  return (
    <div
      className={cn(
        "relative grid gap-5 overflow-hidden rounded-2xl p-5 shadow-xs ring-1 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center",
        showCode ? "bg-sun-soft/70 ring-sun/50" : "bg-card ring-foreground/8",
      )}
    >
      {showCode ? (
        <div className="min-w-0 space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-sun-strong px-2.5 text-xs text-on-sun">
              <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
              Check-in open
            </span>
            <span className="text-sun-ink">
              Closes in <Countdown to={closesAt} serverNow={serverNow} format="clock" refreshOnEnd className="font-mono" /> (at{" "}
              {formatClub(closesAt, "h:mm a")})
            </span>
          </p>
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Code</p>
            <p translate="no" className="font-mono text-5xl leading-tight font-bold tracking-[0.14em] whitespace-nowrap sm:text-6xl">
              <span aria-hidden>{code}</span>
              <span className="sr-only">{code.split("").join(" ")}</span>
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">{present}</span> of {active} members checked in · members enter the code at{" "}
            <span className="font-medium break-words text-foreground"><WebAddress>{props.typedUrl}</WebAddress></span>
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-4">
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn("grid size-11 shrink-0 place-items-center rounded-xl", canOpen ? "bg-sun-soft text-sun-ink" : "bg-muted text-muted-foreground")}
            >
              {canOpen ? <Ticket className="size-5" /> : props.cancelled ? <Lock className="size-5" /> : <CalendarClock className="size-5" />}
            </span>
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">
                {props.cancelled
                  ? "Check-in is off for a cancelled meeting"
                  : hadCheckIn
                    ? "Check-in is closed"
                    : canOpen
                      ? "Ready when you are"
                      : "Check-in opens on the meeting day"}
              </p>
              <p className="text-sm text-muted-foreground">
                {hadCheckIn && closesAt && !props.cancelled
                  ? `It closed at ${formatClub(closesAt, "h:mm a")} with ${present} ${present === 1 ? "member" : "members"} checked in.${canOpen ? " Open it again for latecomers — you'll get a new code." : ""}`
                  : (blockedReason ??
                    "Open check-in at the start of the meeting. A short code and QR code appear for the projector, and members earn XP when they check in.")}
              </p>
            </div>
          </div>
          {canOpen && (
            <div className="flex flex-wrap items-end gap-3">
              <fieldset>
                <legend id={labelId} className="mb-1.5 text-sm font-medium">
                  Keep it open for
                </legend>
                <div role="radiogroup" aria-labelledby={labelId} className="flex w-fit gap-1 rounded-full bg-muted p-1">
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
                        name="check-in-minutes"
                        value={value}
                        checked={minutes === value}
                        onChange={() => setMinutes(value)}
                        disabled={pending}
                        className="sr-only"
                      />
                      {value} min
                    </label>
                  ))}
                </div>
              </fieldset>
              <Button type="button" size="lg" className="h-11 px-5" onClick={openNow} disabled={pending} aria-busy={pending || undefined}>
                {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <DoorOpen aria-hidden data-icon="inline-start" />}
                {hadCheckIn ? "Open again" : "Open check-in"}
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 empty:hidden lg:flex-col lg:items-stretch">
        {code && openedAt && closesAt && props.qr && (
          <ProjectorView
            canLaunch={!!showCode}
            title={props.title}
            dateLabel={props.dateLabel}
            code={code}
            openedAt={openedAt}
            closesAt={closesAt}
            serverNow={serverNow}
            typedUrl={props.typedUrl}
            qr={props.qr}
            present={present}
          />
        )}
        {showCode && props.checkInUrl && (
          <CopyButton value={props.checkInUrl} label="Copy check-in link" size="lg" className="h-11" toastMessage="Check-in link copied." />
        )}
        {showCode && (
          <ConfirmDialog
            title="Close check-in now?"
            description="The code stops working right away. You can still mark members present by hand in the attendance list."
            confirmLabel="Close check-in"
            emoji="lock"
            onConfirm={() => closeCheckInAction(meetingId)}
            trigger={
              <Button type="button" variant="outline" size="lg" className="h-11">
                <DoorClosed aria-hidden data-icon="inline-start" />
                Close check-in
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
