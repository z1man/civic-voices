import Link from "next/link";
import { ArrowRight, Clock3, MapPin } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { isModuleBuilt } from "../config";
import { meetingCountdown, type MeetingSummary } from "../service";
import { HubCard } from "./hub-section";

const STATUS_STYLES = {
  live: "bg-leaf-strong text-on-leaf",
  today: "bg-coral-strong text-on-coral",
  upcoming: "bg-coral-soft text-coral-ink",
} as const;

/** Calendar-page tile: "JAN" over a big "5". */
function DateTile({ date }: { date: Date }) {
  return (
    <div
      aria-hidden
      className="relative flex w-16 shrink-0 flex-col items-center overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10 sm:w-[4.5rem]"
    >
      <span className="w-full bg-coral-strong py-1 text-center text-[0.6875rem] font-bold tracking-[0.16em] text-on-coral uppercase">
        {formatClub(date, "MMM")}
      </span>
      <span className="py-1.5 font-display text-3xl leading-none font-semibold tabular-nums sm:text-[2.125rem]">{formatClub(date, "d")}</span>
      <span className="pb-1.5 text-[0.6875rem] font-medium text-muted-foreground">{formatClub(date, "EEE")}</span>
    </div>
  );
}

/**
 * The next club meeting from the CLUB schedule (club time). RSVP and check-in arrive with the
 * meetings module — until then the card points to the public schedule.
 */
export function NextMeetingCard({ meeting }: { meeting: MeetingSummary | null }) {
  if (!meeting) {
    return (
      <EmptyState
        size="sm"
        variant="card"
        level={3}
        emoji="party-popper"
        tone="coral"
        title="That's a wrap for this term"
        description="Thanks for a great season of writing, speaking, and serving. Watch this space for what's next."
      />
    );
  }

  const meetingsOpen = isModuleBuilt("meetings");
  const countdown = meetingCountdown(meeting);

  return (
    <HubCard className="p-0">
      <div className="relative flex gap-4 p-5 sm:gap-5 sm:p-6">
        <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-50" />
        <DateTile date={meeting.start} />
        <div className="relative min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold",
                STATUS_STYLES[meeting.status],
              )}
            >
              {meeting.status === "live" && (
                <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
              )}
              {countdown}
            </span>
            {meeting.number === 1 && (
              <span className="inline-flex h-6 items-center rounded-full bg-sun-soft px-2.5 text-xs font-semibold text-sun-ink">
                First meeting of the term
              </span>
            )}
          </div>
          <h3 className="font-display text-xl leading-tight font-semibold tracking-tight sm:text-2xl">
            {formatClub(meeting.start, "EEEE, MMMM d")}
          </h3>
          <dl className="grid gap-1.5 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <dt>
                <Clock3 aria-hidden className="size-4 text-coral-ink" />
                <span className="sr-only">Time</span>
              </dt>
              <dd>{CLUB.schedule.timeLabel}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt>
                <MapPin aria-hidden className="size-4 text-coral-ink" />
                <span className="sr-only">Place</span>
              </dt>
              <dd>{CLUB.schedule.location}</dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/70 bg-muted/40 px-5 py-2.5 sm:px-6">
        <p className="text-sm text-muted-foreground">
          Meeting {meeting.number} of {meeting.total}
          {!meetingsOpen && <span> · RSVPs open soon</span>}
        </p>
        <Button asChild variant="ghost" size="sm" className="-mr-2">
          <Link href={meetingsOpen ? "/meetings" : "/schedule"}>
            {meetingsOpen ? "Meeting details" : "All meeting dates"}
            <ArrowRight aria-hidden data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </HubCard>
  );
}
