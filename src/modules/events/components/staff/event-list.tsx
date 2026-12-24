import Link from "next/link";
import { ArrowRight, NotebookPen } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { DateTile } from "@/components/shared/date-tile";
import { Button } from "@/components/ui/button";
import { formatDay, groupByMonthOf } from "@/lib/dates";
import { plural } from "@/lib/text";
import { clubDayKey } from "@/lib/time";
import { cn } from "@/lib/utils";
import { eventDay, eventHours, eventPhase, isOneDay, phaseLabel, placeLabel, staffHref, takenLabel } from "../../service";
import type { StaffEventRow } from "../../staff-queries";
import { AudiencePill, CheckInPill, PhasePill } from "../pills";

const signUps = (event: StaffEventRow) => `${takenLabel(event.capacity, event.registered)}${event.waiting > 0 ? `, ${event.waiting} waiting` : ""}`;

/** Events of the club day, up front: the organizer on their phone needs check-in one tap away. */
export function TodayPanel({ events, now }: { events: StaffEventRow[]; now: Date }) {
  const today = clubDayKey(now);
  const todays = events.filter((event) => event.status === "published" && clubDayKey(event.startsAt) <= today && clubDayKey(event.endsAt) >= today);
  if (todays.length === 0) return null;
  return (
    <div className="mb-8 grid gap-4">
      {todays.map((event) => {
        const phase = eventPhase(event, now);
        const over = phase === "ended";
        return (
          <section key={event.id} aria-labelledby={`today-${event.id}`} className="relative overflow-hidden rounded-2xl bg-midnight p-5 text-paper shadow-sm sm:p-6">
            <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 text-paper opacity-20 [--pattern-color:currentColor]" />
            <div className="relative flex flex-wrap items-center justify-between gap-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-[0.14em] text-sun uppercase">
                  {phase === "live" ? "Happening now" : over ? "Earlier today" : "Today"}
                  {event.checkInOpen && " · Check-in open"}
                </p>
                <h2 id={`today-${event.id}`} className="mt-1 font-display text-2xl leading-tight font-semibold tracking-tight break-words sm:text-3xl">
                  {event.title}
                </h2>
                <p className="mt-1 text-sm text-paper/80">
                  {eventHours(event)} · {placeLabel(event)} · {signUps(event)}
                  {event.attended > 0 && ` · ${event.attended} checked in`}
                </p>
              </div>
              <Button asChild size="lg" className="h-11 bg-sun px-5 text-midnight hover:bg-sun/90">
                <Link href={staffHref(event.id, "check-in")}>
                  {event.checkInOpen ? "Show the code" : over ? "Take attendance" : "Open check-in"}
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Facts({ event, now }: { event: StaffEventRow; now: Date }) {
  const phase = eventPhase(event, now);
  if (phase === "draft") {
    return event.problems.length > 0 ? <span>Still needed: {event.problems.join(" ")}</span> : <span className="font-medium text-leaf-ink">Ready to publish</span>;
  }
  return (
    <>
      {(phase === "cancelled" || phase === "today" || phase === "live") && <PhasePill phase={phase} label={phaseLabel(event, now)} />}
      {event.checkInOpen && <CheckInPill />}
      {event.audience === "public" && <AudiencePill audience="public" />}
      {phase === "ended" ? (
        <span>
          {event.attended} came, {event.registered} had signed up
        </span>
      ) : (
        <span>
          {signUps(event)}
          {phase !== "cancelled" && event.helperSlots > 0 && `, ${event.helpers} of ${plural(event.helperSlots, "helper")}`}
        </span>
      )}
    </>
  );
}

function Rows({ events, now }: { events: StaffEventRow[]; now: Date }) {
  return (
    <DataList>
      {events.map((event) => {
        const phase = eventPhase(event, now);
        const cancelled = phase === "cancelled";
        const ended = phase === "ended";
        return (
          <DataListItem
            key={event.id}
            href={staffHref(event.id)}
            leading={<DateTile date={event.startsAt} size="sm" tone={event.tone} muted={cancelled || ended} />}
            title={
              <>
                <span className={cn("break-words", cancelled && "text-muted-foreground line-through decoration-coral/70")}>{event.title}</span>
                <span className="sr-only">, {formatDay(event.startsAt, "full")}</span>
              </>
            }
            description={`${isOneDay(event) ? eventHours(event) : eventDay(event)} · ${placeLabel(event)}`}
            meta={<Facts event={event} now={now} />}
            trailing={
              ended ? (
                event.hasRecap ? (
                  <span className="hidden text-xs text-muted-foreground sm:block">Recap posted</span>
                ) : (
                  <Button asChild variant="outline" size="sm">
                    <Link href={staffHref(event.id, "recap")} aria-label={`Write a recap of ${event.title}`}>
                      <NotebookPen aria-hidden data-icon="inline-start" />
                      <span className="hidden sm:inline">Write a </span>recap
                    </Link>
                  </Button>
                )
              ) : undefined
            }
          />
        );
      })}
    </DataList>
  );
}

export function StaffEventList({ events, now, byMonth }: { events: StaffEventRow[]; now: Date; byMonth: boolean }) {
  if (!byMonth) return <Rows events={events} now={now} />;
  return (
    <div className="space-y-8">
      {groupByMonthOf(events, (event) => event.startsAt).map((month) => (
        <section key={month.key} aria-labelledby={`month-${month.key}`} className="space-y-3">
          <h2 id={`month-${month.key}`} className="font-display text-lg font-semibold">
            {month.label}
          </h2>
          <Rows events={month.items} now={now} />
        </section>
      ))}
    </div>
  );
}
