import Link from "next/link";
import { ArrowRight, CalendarX2, CircleCheck, Clock3, MapPin, Ticket } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { DEFAULT_MEETING_TITLE } from "@/modules/meetings/constants";
import { DateTile } from "@/modules/meetings/components/date-tile";
import { CheckInOpenPill, PhasePill, SpecialPill } from "@/modules/meetings/components/meeting-pills";
import { RsvpButtons } from "@/modules/meetings/components/rsvp-buttons";
import { getNextMeetingForUser, hasMeetings, type NextMeetingForUser } from "@/modules/meetings/queries";
import { countdownLabel, formatMeetingDate, formatTimeRange } from "@/modules/meetings/service";
import { meetingCountdown, type MeetingSummary } from "../service";
import { HubCard } from "./hub-section";

const STATUS_STYLES = {
  live: "bg-leaf-strong text-on-leaf",
  today: "bg-coral-strong text-on-coral",
  upcoming: "bg-coral-soft text-coral-ink",
} as const;

function TermOver() {
  return (
    <EmptyState
      size="sm"
      variant="card"
      level={3}
      emoji="party-popper"
      tone="coral"
      title="That's a wrap for this term"
      description="Thanks for a great season of speaking, thinking, and serving. Watch this space for what's next."
    />
  );
}

function Facts({ time, place }: { time: string; place: string }) {
  return (
    <dl className="grid gap-1.5 text-sm text-muted-foreground">
      <div className="flex items-center gap-2">
        <dt>
          <Clock3 aria-hidden className="size-4 text-coral-ink" />
          <span className="sr-only">Time</span>
        </dt>
        <dd>{time}</dd>
      </div>
      <div className="flex items-center gap-2">
        <dt>
          <MapPin aria-hidden className="size-4 text-coral-ink" />
          <span className="sr-only">Place</span>
        </dt>
        <dd>{place}</dd>
      </div>
    </dl>
  );
}

function Footer({ number, total, href, label }: { number: number | null; total: number; href: string; label: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/70 bg-muted/40 px-5 py-2.5 sm:px-6">
      <p className="text-sm text-muted-foreground">{number ? `Meeting ${number} of ${total}` : "In addition to the weekly meetings"}</p>
      <Button asChild variant="ghost" size="sm" className="-mr-2">
        <Link href={href}>
          {label}
          <ArrowRight aria-hidden data-icon="inline-end" />
        </Link>
      </Button>
    </div>
  );
}

/**
 * The next club meeting on the hub, from the meetings module: countdown, RSVP buttons with the anonymous
 * "going" count, and a check-in call to action while check-in is open. Falls back to the `CLUB` schedule
 * summary (`summarizeNextMeeting`) when the meetings table is empty or can't be read.
 */
export async function NextMeetingCard({ user, now, fallback }: { user: SessionUser; now: Date; fallback: MeetingSummary | null }) {
  let next: NextMeetingForUser | null = null;
  let useSchedule = false;
  try {
    next = await getNextMeetingForUser(user, now);
    useSchedule = !next && !(await hasMeetings());
  } catch (error) {
    console.error("[hub] couldn't load the next meeting; showing the club schedule instead", error);
    useSchedule = true;
  }
  if (useSchedule) return <ScheduleMeetingCard meeting={fallback} />;
  if (!next) return <TermOver />;

  const { meeting, phase } = next;
  const canAttend = can(user, "rewards.earn");
  const checkInCta = next.checkInOpen && !next.attended && canAttend;

  return (
    <HubCard className="p-0">
      <div className="relative flex gap-4 p-5 sm:gap-5 sm:p-6">
        <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-50" />
        <DateTile date={meeting.startsAt} />
        <div className="relative min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <PhasePill phase={phase} label={countdownLabel(meeting, now)} />
            {next.number === 1 && phase === "upcoming" && (
              <span className="inline-flex h-6 items-center rounded-full bg-sun-soft px-2.5 text-xs font-semibold text-sun-ink">First meeting of the term</span>
            )}
            {meeting.kind === "special" && <SpecialPill />}
            {next.checkInOpen && <CheckInOpenPill />}
          </div>
          <h3 className="font-display text-xl leading-tight font-semibold tracking-tight sm:text-2xl">{formatMeetingDate(meeting.startsAt, "long")}</h3>
          {meeting.title !== DEFAULT_MEETING_TITLE && <p className="font-medium">{meeting.title}</p>}
          <Facts time={formatTimeRange(meeting.startsAt, meeting.endsAt)} place={meeting.location} />
        </div>
      </div>

      {next.cancelledBefore.length > 0 && (
        <p className="flex items-start gap-2 border-t border-border/70 px-5 py-2.5 text-sm text-coral-ink sm:px-6">
          <CalendarX2 aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            No meeting on {next.cancelledBefore.map((cancelled) => formatMeetingDate(cancelled.startsAt, "short")).join(", ")} — cancelled.
          </span>
        </p>
      )}

      <div className="relative border-t border-border/70 px-5 py-4 sm:px-6">
        {checkInCta ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-semibold">
              <Ticket aria-hidden className="size-4 text-sun-ink" />
              Check-in is open
            </p>
            <Button asChild>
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
            disabledReason={canAttend ? null : "Guests can follow the schedule — RSVPs are for club members."}
          />
        )}
      </div>

      <Footer number={next.number} total={next.total} href={`/meetings/${meeting.date}`} label="Meeting details" />
      {/* "Check in now" appears by itself when a leader opens check-in. */}
      {canAttend && !next.attended && !next.checkInOpen && (phase === "today" || phase === "live") && (
        <RefreshEvery seconds={20} start={meeting.startsAt.toISOString()} end={meeting.endsAt.toISOString()} />
      )}
    </HubCard>
  );
}

/** Placeholder with the card's shape while the next meeting loads. */
export function NextMeetingCardSkeleton() {
  return (
    <HubCard aria-hidden className="p-0">
      <div className="flex gap-4 p-5 sm:gap-5 sm:p-6">
        <Skeleton className="h-24 w-16 rounded-xl sm:w-[4.5rem]" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-6 w-32 rounded-full" />
          <Skeleton className="h-7 w-56 max-w-full" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-52 max-w-full" />
        </div>
      </div>
      <div className="flex gap-2 border-t border-border/70 px-5 py-4 sm:px-6">
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-9 w-24 rounded-full" />
        ))}
      </div>
    </HubCard>
  );
}

/** The next meeting from the `CLUB` schedule only (used when the meetings table can't be read). */
function ScheduleMeetingCard({ meeting }: { meeting: MeetingSummary | null }) {
  if (!meeting) return <TermOver />;
  return (
    <HubCard className="p-0">
      <div className="relative flex gap-4 p-5 sm:gap-5 sm:p-6">
        <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-50" />
        <DateTile date={meeting.start} />
        <div className="relative min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold", STATUS_STYLES[meeting.status])}>
              {meeting.status === "live" && <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />}
              {meetingCountdown(meeting)}
            </span>
            {meeting.number === 1 && (
              <span className="inline-flex h-6 items-center rounded-full bg-sun-soft px-2.5 text-xs font-semibold text-sun-ink">First meeting of the term</span>
            )}
          </div>
          <h3 className="font-display text-xl leading-tight font-semibold tracking-tight sm:text-2xl">{formatClub(meeting.start, "EEEE, MMMM d")}</h3>
          <Facts time={CLUB.schedule.timeLabel} place={CLUB.schedule.location} />
        </div>
      </div>
      <Footer number={meeting.number} total={meeting.total} href="/meetings" label="All meetings" />
    </HubCard>
  );
}
