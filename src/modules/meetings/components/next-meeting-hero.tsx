import Link from "next/link";
import { ArrowRight, CalendarPlus, CircleCheck, Clock3, Hourglass, MapPin, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_MEETING_TITLE } from "../constants";
import type { NextMeetingForUser } from "../queries";
import { countdownLabel, formatMeetingDate, formatTimeRange } from "../service";
import { Countdown } from "./countdown";
import { DateTile } from "./date-tile";
import { CheckInOpenPill, PhasePill, SpecialPill } from "./meeting-pills";
import { RsvpButtons } from "./rsvp-buttons";

/**
 * The next (or in-progress) meeting: big date, countdown, RSVP buttons with the anonymous "going" count,
 * and a check-in call to action while the window is open.
 */
export function NextMeetingHero({ next, now, rsvpDisabledReason }: { next: NextMeetingForUser; now: Date; rsvpDisabledReason: string | null }) {
  const { meeting, phase } = next;
  const live = phase === "live";
  const checkInCta = next.checkInOpen && !next.attended && !rsvpDisabledReason;

  return (
    <section
      aria-labelledby="next-meeting-heading"
      className="relative isolate overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-foreground/8"
    >
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-60" />
      <div aria-hidden className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full bg-coral-soft opacity-80 blur-3xl dark:opacity-30" />

      <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:gap-7 sm:p-7">
        <DateTile date={meeting.startsAt} size="lg" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <PhasePill phase={phase} label={countdownLabel(meeting, now)} />
            {meeting.kind === "special" && <SpecialPill />}
            {next.checkInOpen && <CheckInOpenPill />}
            {next.number && (
              <span className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Meeting {next.number} of {next.total}
              </span>
            )}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-[0.16em] text-coral-ink uppercase">{live ? "Happening now" : "Next meeting"}</p>
            <h2 id="next-meeting-heading" className="font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
              {formatMeetingDate(meeting.startsAt, "long")}
            </h2>
            {meeting.title !== DEFAULT_MEETING_TITLE && <p className="text-lg font-medium text-foreground/90">{meeting.title}</p>}
          </div>
          <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <dt>
                <Clock3 aria-hidden className="size-4 text-coral-ink" />
                <span className="sr-only">Time</span>
              </dt>
              <dd>{formatTimeRange(meeting.startsAt, meeting.endsAt)} (Pacific)</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>
                <MapPin aria-hidden className="size-4 text-coral-ink" />
                <span className="sr-only">Place</span>
              </dt>
              <dd>{meeting.location}</dd>
            </div>
          </dl>
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <Hourglass aria-hidden className="size-4 text-muted-foreground" />
            {live ? "Ends in " : "Starts in "}
            <Countdown to={(live ? meeting.endsAt : meeting.startsAt).toISOString()} serverNow={now.getTime()} refreshOnEnd />
          </p>
        </div>
      </div>

      <div className="relative grid gap-4 border-t border-border/70 bg-muted/40 px-5 py-4 sm:px-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        {checkInCta ? (
          <div className="flex flex-wrap items-center gap-3">
            <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sun-strong text-on-sun">
              <Ticket className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Check-in is open</p>
              <p className="text-sm text-muted-foreground">Enter the code on the screen to record your attendance.</p>
            </div>
            <Button asChild size="lg" className="h-11 px-5">
              <Link href="/meetings/check-in">
                Check in now
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        ) : next.attended ? (
          <p className="flex items-center gap-2 font-semibold text-leaf-ink">
            <CircleCheck aria-hidden className="size-5" />
            You&apos;re checked in — thanks for coming!
          </p>
        ) : (
          <RsvpButtons
            meetingId={meeting.id}
            initialResponse={next.rsvp}
            initialGoing={next.goingCount}
            disabledReason={rsvpDisabledReason}
          />
        )}
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/meetings/${meeting.date}`}>
              {meeting.hasAgenda ? "View agenda" : "Meeting details"}
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <a href={`/calendar.ics?date=${meeting.date}`} download>
              <CalendarPlus aria-hidden data-icon="inline-start" />
              Add to calendar
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}
