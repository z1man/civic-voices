import Link from "next/link";
import { ArrowRight, CalendarPlus, Clock, MapPin } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { formatTimeRange } from "@/lib/dates";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { formatMeetingDate, termName, type NextMeeting } from "../schedule";

/** Cut-out notches above and below the perforation (true transparency, so it can overlap other cards). */
const NOTCHES =
  "radial-gradient(circle at var(--stub) 0, transparent 0.6rem, black calc(0.6rem + 0.5px)), radial-gradient(circle at var(--stub) 100%, transparent 0.6rem, black calc(0.6rem + 0.5px))";

/** Calendar feed of every meeting (served by the meetings module). */
export const CALENDAR_FEED = "/calendar.ics";

export type NextMeetingTicketProps = {
  next: NextMeeting | null;
  /** Heading level for the card title. Default 2. */
  level?: 2 | 3;
  /** Id of the card title (unique per page). */
  titleId?: string;
  className?: string;
};

/**
 * The next club meeting as a "meeting pass" — date stub, countdown, time, place and an add-to-calendar
 * link. After the last meeting it turns into a friendly end-of-term card.
 */
export function NextMeetingTicket({ next, level = 2, titleId = "next-meeting-title", className }: NextMeetingTicketProps) {
  const Heading = level === 2 ? "h2" : "h3";

  if (!next) {
    return (
      <article
        aria-labelledby={titleId}
        className={cn("rounded-[1.25rem] bg-card p-6 shadow-lg ring-1 ring-foreground/8", className)}
      >
        <div className="flex items-start gap-4">
          <Emoji name="party-popper" size={48} decorative />
          <div className="space-y-1.5">
            <Heading id={titleId} className="font-display text-xl font-semibold">
              That&apos;s a wrap for {termName()}
            </Heading>
            <p className="text-sm text-muted-foreground">Every meeting this term is complete. Check the schedule for what&apos;s next.</p>
            <Link href="/schedule" className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline">
              See the schedule
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  const { meeting, label, isFirst, isLast } = next;
  const live = meeting.status === "live";
  const title = live ? "Meeting now" : isFirst ? "First meeting" : isLast ? "Last meeting" : "Next meeting";

  return (
    <div className={cn("[filter:drop-shadow(0_18px_26px_color-mix(in_srgb,var(--shadow-tint)_22%,transparent))]", className)}>
      <article
        aria-labelledby={titleId}
        className="flex rounded-[1.25rem] bg-sun text-on-sun"
        style={
          {
            "--stub": "5.75rem",
            maskImage: NOTCHES,
            WebkitMaskImage: NOTCHES,
            maskComposite: "intersect",
            WebkitMaskComposite: "source-in",
          } as React.CSSProperties
        }
      >
        <div
          aria-hidden
          className="flex w-[5.75rem] shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-on-sun/20 px-2 py-5 text-center"
        >
          <span className="text-[0.6875rem] font-bold tracking-[0.18em] uppercase">{formatClub(meeting.start, "MMM")}</span>
          <span className="font-display text-[2.75rem] leading-none font-semibold tracking-tight tabular-nums">
            {formatClub(meeting.start, "d")}
          </span>
          <span className="mt-0.5 text-[0.6875rem] font-semibold tracking-[0.18em] uppercase opacity-75">
            {formatClub(meeting.start, "EEE")}
          </span>
        </div>
        <div className="min-w-0 flex-1 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <Heading id={titleId} className="font-sans text-[0.6875rem] font-bold tracking-[0.18em] uppercase">
              {title}
            </Heading>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-midnight px-2.5 py-1 text-xs font-semibold text-paper">
              {live && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-leaf" />}
              {label}
            </span>
          </div>
          <p className="mt-1.5 font-display text-xl leading-tight font-semibold tracking-tight text-balance min-[400px]:text-[1.375rem]">
            <time dateTime={meeting.start.toISOString()}>{formatMeetingDate(meeting, "long")}</time>
          </p>
          {meeting.title && <p className="mt-1 text-sm font-semibold break-words">{meeting.title}</p>}
          <ul className="mt-1.5 space-y-0.5 text-sm">
            <li className="flex items-center gap-1.5">
              <Clock aria-hidden className="size-3.5 shrink-0" />
              <span className="font-semibold">{formatTimeRange(meeting.start, meeting.end)}</span>
            </li>
            <li className="flex items-center gap-1.5">
              <MapPin aria-hidden className="size-3.5 shrink-0" />
              <span>{meeting.place ?? "Place shared with members"}</span>
            </li>
          </ul>
          <a
            href={CALENDAR_FEED}
            className="mt-3 inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold underline decoration-on-sun/35 underline-offset-4 transition-colors hover:decoration-on-sun"
          >
            <CalendarPlus aria-hidden className="size-4" />
            Add to calendar
          </a>
        </div>
      </article>
    </div>
  );
}
