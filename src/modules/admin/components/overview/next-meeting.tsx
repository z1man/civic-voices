import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, MapPin } from "lucide-react";
import { CLUB, listMeetingDates } from "@/config/club";
import { clubDayKey, formatClub, nextMeetingFrom } from "@/lib/time";
import { cn } from "@/lib/utils";
import { countdownLabel, dayKeyDiff } from "../../service";

/** The next club meeting from the schedule in `src/config/club.ts` (or "in progress" / "term over"). */
export function NextMeetingCard({ now, showManageLink, className }: { now: Date; showManageLink: boolean; className?: string }) {
  const slot = nextMeetingFrom(listMeetingDates(), now);
  const live = !!slot && slot.start.getTime() <= now.getTime();
  const days = slot ? dayKeyDiff(clubDayKey(now), slot.date) : 0;

  return (
    <section
      aria-labelledby="next-meeting-title"
      className={cn("relative overflow-hidden rounded-xl bg-midnight p-5 text-paper shadow-sm sm:p-6", className)}
    >
      <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 text-paper opacity-20 [--pattern-color:currentColor]" />
      <div className="relative">
        <p className="text-xs font-semibold tracking-[0.14em] text-sun uppercase">{live ? "Happening now" : "Next meeting"}</p>
        {slot ? (
          <>
            <h2 id="next-meeting-title" className="mt-2 font-display text-2xl leading-tight font-semibold tracking-tight">
              {formatClub(slot.start, "EEEE, MMMM d")}
            </h2>
            {!live && (
              <p className="mt-1 inline-flex rounded-full bg-white/10 px-2.5 py-0.5 text-sm font-semibold text-paper">{countdownLabel(days)}</p>
            )}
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
            <h2 id="next-meeting-title" className="mt-2 font-display text-2xl leading-tight font-semibold tracking-tight">
              The term has wrapped up
            </h2>
            <p className="mt-2 text-sm text-paper/85">Add next term&apos;s dates to the club schedule to see the next meeting here.</p>
          </>
        )}
        {showManageLink && (
          <Link
            href="/admin/meetings"
            className="mt-5 inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-sun underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-sun/50"
          >
            Meeting tools
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </section>
  );
}
