import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, MapPin, Ticket, Users } from "lucide-react";
import { CLUB, listMeetingDates } from "@/config/club";
import { clubDayKey, formatClub, nextMeetingFrom } from "@/lib/time";
import { cn } from "@/lib/utils";
import { DEFAULT_MEETING_TITLE } from "@/modules/meetings/constants";
import { getNextMeetingOverview, hasMeetings, type NextMeetingOverview } from "@/modules/meetings/queries";
import { formatTimeRange } from "@/modules/meetings/service";
import { countdownLabel, dayKeyDiff } from "../../service";

type CardProps = { now: Date; showManageLink: boolean; className?: string };

const FRAME = "relative overflow-hidden rounded-xl bg-midnight p-5 text-paper shadow-sm sm:p-6";
const TITLE = "mt-2 font-display text-2xl leading-tight font-semibold tracking-tight";

function Pattern() {
  return <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 text-paper opacity-20 [--pattern-color:currentColor]" />;
}

function ManageLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="mt-5 inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-sun underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-sun/50"
    >
      {label}
      <ArrowRight aria-hidden className="size-4" />
    </Link>
  );
}

/**
 * The next club meeting on the admin overview, from the meetings module (going count, check-in state), with
 * the `CLUB` schedule as the fallback when the meetings table is empty or can't be read.
 */
export async function NextMeetingCard({ now, showManageLink, className }: CardProps) {
  let next: NextMeetingOverview | null = null;
  let useSchedule = false;
  try {
    next = await getNextMeetingOverview(now);
    useSchedule = !next && !(await hasMeetings());
  } catch (error) {
    console.error("[admin] couldn't load the next meeting; showing the club schedule instead", error);
    useSchedule = true;
  }
  if (useSchedule) return <ScheduleNextMeetingCard now={now} showManageLink={showManageLink} className={className} />;

  if (!next) {
    return (
      <section aria-labelledby="next-meeting-title" className={cn(FRAME, className)}>
        <Pattern />
        <div className="relative">
          <p className="text-xs font-semibold tracking-[0.14em] text-sun uppercase">Next meeting</p>
          <h2 id="next-meeting-title" className={TITLE}>
            Nothing else is scheduled
          </h2>
          <p className="mt-2 text-sm text-paper/85">Add a special meeting, or add next term&apos;s dates to the club schedule.</p>
          {showManageLink && <ManageLink href="/admin/meetings" label="Meeting tools" />}
        </div>
      </section>
    );
  }

  const { meeting, phase } = next;
  const live = phase === "live";
  const days = dayKeyDiff(clubDayKey(now), meeting.date);
  return (
    <section aria-labelledby="next-meeting-title" className={cn(FRAME, className)}>
      <Pattern />
      <div className="relative">
        <p className="text-xs font-semibold tracking-[0.14em] text-sun uppercase">{live ? "Happening now" : "Next meeting"}</p>
        <h2 id="next-meeting-title" className={TITLE}>
          {formatClub(meeting.startsAt, "EEEE, MMMM d")}
        </h2>
        <div className="mt-1 flex flex-wrap gap-2">
          {!live && <p className="inline-flex rounded-full bg-white/10 px-2.5 py-0.5 text-sm font-semibold text-paper">{countdownLabel(days)}</p>}
          {next.checkInOpen && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-sun px-2.5 py-0.5 text-sm font-semibold text-midnight">
              <Ticket aria-hidden className="size-3.5" />
              Check-in open
            </p>
          )}
        </div>
        <ul className="mt-4 grid gap-2 text-sm text-paper/85">
          {meeting.title !== DEFAULT_MEETING_TITLE && (
            <li className="flex items-center gap-2 font-semibold text-paper">
              <CalendarDays aria-hidden className="size-4 shrink-0 text-sun" />
              {meeting.title}
            </li>
          )}
          <li className="flex items-center gap-2">
            <Clock aria-hidden className="size-4 shrink-0 text-sun" />
            {formatTimeRange(meeting.startsAt, meeting.endsAt)}
          </li>
          <li className="flex items-center gap-2">
            <MapPin aria-hidden className="size-4 shrink-0 text-sun" />
            {meeting.location}
          </li>
          <li className="flex items-center gap-2">
            <Users aria-hidden className="size-4 shrink-0 text-sun" />
            {next.goingCount} going{live || next.attendedCount > 0 ? ` · ${next.attendedCount} checked in` : ""}
          </li>
        </ul>
        {showManageLink && (
          <ManageLink href={`/admin/meetings/${meeting.date}`} label={next.isToday ? (next.checkInOpen ? "Show the check-in code" : "Open check-in") : "Meeting tools"} />
        )}
      </div>
    </section>
  );
}

/** The next club meeting from the schedule in `src/config/club.ts` (or "in progress" / "term over"). */
function ScheduleNextMeetingCard({ now, showManageLink, className }: CardProps) {
  const slot = nextMeetingFrom(listMeetingDates(), now);
  const live = !!slot && slot.start.getTime() <= now.getTime();
  const days = slot ? dayKeyDiff(clubDayKey(now), slot.date) : 0;

  return (
    <section aria-labelledby="next-meeting-title" className={cn(FRAME, className)}>
      <Pattern />
      <div className="relative">
        <p className="text-xs font-semibold tracking-[0.14em] text-sun uppercase">{live ? "Happening now" : "Next meeting"}</p>
        {slot ? (
          <>
            <h2 id="next-meeting-title" className={TITLE}>
              {formatClub(slot.start, "EEEE, MMMM d")}
            </h2>
            {!live && <p className="mt-1 inline-flex rounded-full bg-white/10 px-2.5 py-0.5 text-sm font-semibold text-paper">{countdownLabel(days)}</p>}
            <ul className="mt-4 grid gap-2 text-sm text-paper/85">
              <li className="flex items-center gap-2">
                <Clock aria-hidden className="size-4 shrink-0 text-sun" />
                {CLUB.schedule.timeLabel}
              </li>
              <li className="flex items-center gap-2">
                <MapPin aria-hidden className="size-4 shrink-0 text-sun" />
                {CLUB.schedule.location}
              </li>
              <li className="flex items-center gap-2">
                <CalendarDays aria-hidden className="size-4 shrink-0 text-sun" />
                {CLUB.schedule.termLabel}
              </li>
            </ul>
          </>
        ) : (
          <>
            <h2 id="next-meeting-title" className={TITLE}>
              The term has wrapped up
            </h2>
            <p className="mt-2 text-sm text-paper/85">Add next term&apos;s dates to the club schedule to see the next meeting here.</p>
          </>
        )}
        {showManageLink && <ManageLink href="/admin/meetings" label="Meeting tools" />}
      </div>
    </section>
  );
}
