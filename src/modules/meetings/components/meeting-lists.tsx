import Link from "next/link";
import { ChevronDown, FileText } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { DEFAULT_MEETING_TITLE } from "../constants";
import type { MemberMeeting } from "../queries";
import { formatMeetingDate, formatTimeRange, groupByMonth, isCheckInOpen, meetingPhase } from "../service";
import { DateTile } from "./date-tile";
import { AttendedPill, CheckInOpenPill, PhasePill, RsvpPill, SpecialPill } from "./meeting-pills";

function describe(meeting: MemberMeeting): string {
  const parts = [formatTimeRange(meeting.startsAt, meeting.endsAt)];
  if (meeting.location !== CLUB.schedule.location) parts.push(meeting.location);
  return parts.join(" · ");
}

function rowTitle(meeting: MemberMeeting): React.ReactNode {
  const date = formatMeetingDate(meeting.startsAt, "long");
  const text = meeting.title === DEFAULT_MEETING_TITLE ? date : `${date} · ${meeting.title}`;
  return meeting.status === "cancelled" ? <span className="text-muted-foreground line-through decoration-coral/70">{text}</span> : text;
}

/** Upcoming meetings grouped by month (the first two months open), with the member's own RSVP and status pills. */
export function UpcomingMeetings({ meetings, now }: { meetings: MemberMeeting[]; now: Date }) {
  return (
    <div className="space-y-4">
      {groupByMonth(meetings).map((month, index) => (
        <details key={month.key} open={index < 2} className="group/month">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg py-2 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
            <h3 className="font-display text-lg font-semibold">{month.label}</h3>
            <span className="text-xs font-medium tracking-wide text-muted-foreground">
              {month.items.length} {month.items.length === 1 ? "meeting" : "meetings"}
            </span>
            <span aria-hidden className="h-px flex-1 bg-border/80" />
            <ChevronDown aria-hidden className="size-4 text-muted-foreground transition-transform duration-200 group-open/month:rotate-180 motion-reduce:transition-none" />
          </summary>
          <DataList className="mt-2 mb-3">
            {month.items.map((meeting) => {
              const phase = meetingPhase(meeting, now);
              const cancelled = phase === "cancelled";
              const pills = cancelled ? (
                <PhasePill phase="cancelled" />
              ) : (
                <>
                  {(phase === "today" || phase === "live") && <PhasePill phase={phase} />}
                  {isCheckInOpen(meeting, now) && <CheckInOpenPill />}
                  {meeting.kind === "special" && <SpecialPill />}
                  {meeting.myRsvp && <RsvpPill response={meeting.myRsvp} />}
                </>
              );
              const hasPills = cancelled || phase === "today" || phase === "live" || meeting.kind === "special" || !!meeting.myRsvp;
              return (
                <DataListItem
                  key={meeting.id}
                  href={`/meetings/${meeting.date}`}
                  leading={<DateTile date={meeting.startsAt} size="sm" muted={cancelled} />}
                  title={rowTitle(meeting)}
                  description={cancelled && meeting.cancelReason ? meeting.cancelReason : describe(meeting)}
                  meta={hasPills ? pills : undefined}
                  trailing={
                    !cancelled && meeting.goingCount > 0 ? (
                      <span className="text-xs whitespace-nowrap text-muted-foreground">
                        <span className="font-semibold text-foreground tabular-nums">{meeting.goingCount}</span> going
                      </span>
                    ) : undefined
                  }
                />
              );
            })}
          </DataList>
        </details>
      ))}
    </div>
  );
}

/** Past meetings, newest first, with "Minutes" links and the member's own attended mark (private). */
export function PastMeetings({ meetings, showAttendance }: { meetings: MemberMeeting[]; showAttendance: boolean }) {
  return (
    <DataList aria-label="Past meetings">
      {meetings.map((meeting) => {
        const cancelled = meeting.status === "cancelled";
        return (
          <DataListItem
            key={meeting.id}
            href={`/meetings/${meeting.date}`}
            leading={<DateTile date={meeting.startsAt} size="sm" muted />}
            title={rowTitle(meeting)}
            description={cancelled ? "Cancelled" : describe(meeting)}
            meta={!cancelled && showAttendance ? <AttendedPill attended={meeting.attended} /> : undefined}
            trailing={
              meeting.hasMinutes ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/meetings/${meeting.date}#minutes`} aria-label={`Minutes for ${formatMeetingDate(meeting.startsAt, "long")}`}>
                    <FileText aria-hidden data-icon="inline-start" />
                    Minutes
                  </Link>
                </Button>
              ) : undefined
            }
          />
        );
      })}
    </DataList>
  );
}
