import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMeetingDate, termName, type Meeting, type MeetingMonth, type MeetingStatus } from "../schedule";

const STATUS_TEXT: Record<MeetingStatus, string> = {
  past: "done",
  live: "happening now",
  next: "next meeting",
  upcoming: "upcoming",
  cancelled: "cancelled",
};

function DateChip({ meeting }: { meeting: Meeting }) {
  const day = meeting.date.slice(8).replace(/^0/, "");
  const { status } = meeting;
  return (
    <div className="flex flex-col items-center gap-1">
      <span
        className={cn(
          "relative grid size-10 place-items-center rounded-xl font-display text-base font-semibold tabular-nums sm:size-11 sm:text-lg",
          (status === "past" || status === "cancelled") && "bg-muted text-muted-foreground",
          status === "cancelled" && "line-through",
          status === "upcoming" && "bg-card text-foreground shadow-xs ring-1 ring-foreground/10",
          status === "next" && "bg-coral-strong text-on-coral shadow-md ring-4 ring-coral/20",
          status === "live" && "bg-leaf-strong text-on-leaf shadow-md ring-4 ring-leaf/25",
        )}
      >
        <span aria-hidden>{day}</span>
        {status === "past" && (
          <span aria-hidden className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-card shadow-xs ring-1 ring-foreground/10">
            <Check className="size-2.5 text-leaf-ink" strokeWidth={3} />
          </span>
        )}
        <span className="sr-only">
          {formatMeetingDate(meeting, "long")}, {STATUS_TEXT[status]}
        </span>
      </span>
      {(status === "next" || status === "live") && (
        <span aria-hidden className={cn("text-[0.625rem] font-bold tracking-[0.14em] uppercase", status === "live" ? "text-leaf-ink" : "text-coral-ink")}>
          {status === "live" ? "Now" : "Next"}
        </span>
      )}
    </div>
  );
}

/** Compact term calendar: one column per month with every meeting date and its status. */
export function TermCalendar({ months, className }: { months: MeetingMonth[]; className?: string }) {
  const cancelled = months.some((month) => month.meetings.some((meeting) => meeting.cancelled));
  return (
    <div className={className}>
      <ol
        aria-label={`${termName()} meeting dates`}
        className="grid gap-1.5 sm:gap-3"
        style={{ gridTemplateColumns: `repeat(${Math.max(months.length, 1)}, minmax(0, 1fr))` }}
      >
        {months.map((month) => (
          <li key={month.key} className="min-w-0">
            <h3 className="text-center font-sans text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              <span aria-hidden>{month.label.slice(0, 3)}</span>
              <span className="sr-only">{month.label}</span>
            </h3>
            <ol className="mt-3 flex flex-col items-center gap-2.5">
              {month.meetings.map((meeting) => (
                <li key={meeting.date}>
                  <DateChip meeting={meeting} />
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-[4px] bg-muted ring-1 ring-foreground/10" />
          Done
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-[4px] bg-coral-strong" />
          Next
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-[4px] bg-card ring-1 ring-foreground/15" />
          Upcoming
        </li>
        {cancelled && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="grid size-4 place-items-center rounded-[4px] bg-muted text-[0.625rem] leading-none line-through ring-1 ring-foreground/10">7</span>
            Cancelled
          </li>
        )}
      </ul>
    </div>
  );
}
