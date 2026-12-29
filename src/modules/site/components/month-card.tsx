import { Check } from "lucide-react";
import { formatTimeRange } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { formatMeetingDate, type Meeting, type MeetingMonth } from "../schedule";

function StatusPill({ status }: { status: Meeting["status"] }) {
  if (status === "upcoming") return null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide uppercase",
        status === "past" && "bg-muted text-muted-foreground",
        status === "next" && "bg-coral-strong text-on-coral",
        status === "live" && "bg-leaf-strong text-on-leaf",
        status === "cancelled" && "bg-coral-soft text-coral-ink",
      )}
    >
      {status === "past" && <Check aria-hidden className="size-3" strokeWidth={3} />}
      {status === "live" && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-current" />}
      {status === "past" ? "Done" : status === "live" ? "Now" : status === "cancelled" ? "Cancelled" : "Next"}
    </span>
  );
}

/** One month of meetings as a card: each date with its meeting number, or what is different this time, and its state. */
export function MonthCard({ month }: { month: MeetingMonth }) {
  const headingId = `month-${month.key}`;
  const held = month.meetings.filter((meeting) => !meeting.cancelled).length;
  return (
    <section aria-labelledby={headingId} className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={headingId} className="font-display text-2xl font-semibold tracking-tight">
          {month.label}
        </h3>
        <p className="text-sm text-muted-foreground tabular-nums">
          {held} {held === 1 ? "meeting" : "meetings"}
        </p>
      </div>
      <ol className="mt-3 divide-y divide-border/70">
        {month.meetings.map((meeting) => {
          const highlighted = meeting.status === "next" || meeting.status === "live";
          const muted = meeting.status === "past" || meeting.cancelled;
          return (
            <li
              key={meeting.date}
              aria-current={highlighted ? "date" : undefined}
              className={cn("flex items-center gap-3.5 py-3", muted && "text-muted-foreground")}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-11 shrink-0 place-items-center rounded-xl font-display text-lg font-semibold tabular-nums",
                  muted && "bg-muted",
                  meeting.cancelled && "line-through",
                  meeting.status === "upcoming" && "bg-coral-soft text-coral-ink",
                  meeting.status === "next" && "bg-coral-strong text-on-coral shadow-sm",
                  meeting.status === "live" && "bg-leaf-strong text-on-leaf shadow-sm",
                )}
              >
                {meeting.date.slice(8).replace(/^0/, "")}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-[0.9375rem] font-semibold", muted ? "text-muted-foreground" : "text-foreground", meeting.cancelled && "line-through")}>
                  <time dateTime={meeting.start.toISOString()}>{formatMeetingDate(meeting, "long")}</time>
                </p>
                <p className="text-xs break-words text-muted-foreground">
                  {meeting.cancelled ? (
                    "This meeting doesn't take place."
                  ) : (
                    <>
                      {meeting.title ?? (meeting.number ? `Meeting ${meeting.number}` : "Special meeting")} ·{" "}
                      <span className="whitespace-nowrap">{formatTimeRange(meeting.start, meeting.end)}</span>
                    </>
                  )}
                </p>
              </div>
              <StatusPill status={meeting.status} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
