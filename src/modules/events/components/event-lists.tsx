import Link from "next/link";
import { ArrowRight, Clock3, MapPin, NotebookText, Ticket, Users } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { DateTile } from "@/components/shared/date-tile";
import { Button } from "@/components/ui/button";
import { formatDay, groupByMonthOf } from "@/lib/dates";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { EVENT_KIND_META } from "../constants";
import type { EventCard } from "../queries";
import { eventDay, eventHours, eventPhase, eventWhen, isOneDay, memberHref, phaseLabel, placeLabel, signUpState, spotsLabel } from "../service";
import { AttendedPill, CheckInPill, EventArt, HelpingPill, KindPill, MySignUpPill, PhasePill } from "./pills";

/** "5 of 12 spots left" · "Full, waitlist open" · "Sign-ups closed" · "7 people signed up" */
export function availability(event: EventCard, now: Date): string | null {
  const state = signUpState(event, event.registered, now);
  if (state === "waitlist") return "Full, waitlist open";
  if (state === "full") return "Full";
  if (state === "closed") return "Sign-ups closed";
  if (state !== "open") return null;
  if (event.capacity !== null) return spotsLabel(event.capacity, event.spotsLeft);
  return event.registered > 0 ? `${plural(event.registered, "person", "people")} signed up` : "Open to every member";
}

/** The next event, large: when, where, how many spots, and the way in. Guests aren't offered a sign-up they can't use. */
export function NextEvent({ event, now, canSignUp }: { event: EventCard; now: Date; canSignUp: boolean }) {
  const phase = eventPhase(event, now);
  const spots = availability(event, now);
  const state = signUpState(event, event.registered, now);
  const label = event.mine
    ? "See your event"
    : canSignUp && state === "open"
      ? "See details and sign up"
      : canSignUp && state === "waitlist"
        ? "See details and join the waitlist"
        : "See details";
  return (
    <section aria-labelledby="next-event-title" className="relative isolate overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-foreground/8">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <div className="flex flex-col items-start gap-5 p-5 sm:flex-row sm:gap-7 sm:p-7">
        <DateTile date={event.startsAt} size="lg" tone={event.tone} />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <PhasePill phase={phase} label={phaseLabel(event, now)} />
            <KindPill kind={event.kind} tone={event.tone} />
            {event.checkInOpen && !event.attended && <CheckInPill />}
            {event.mine && <MySignUpPill mine={event.mine} />}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">{phase === "live" ? "Happening now" : "Next event"}</p>
            <h2 id="next-event-title" className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
              <Link href={memberHref(event.slug)} className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                {event.title}
              </Link>
            </h2>
            {event.summary && <p className="max-w-2xl text-pretty text-muted-foreground">{event.summary}</p>}
          </div>
          <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            <Fact icon={Clock3} label="When">
              {eventWhen(event)}
            </Fact>
            <Fact icon={MapPin} label="Where">
              {placeLabel(event)}
            </Fact>
            {spots && (
              <Fact icon={Users} label="Spots">
                {spots}
              </Fact>
            )}
          </dl>
        </div>
        <EventArt emoji={event.emoji} tone={event.tone} size="lg" className="hidden self-center lg:grid" />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-muted/40 px-5 py-4 sm:px-7">
        {event.checkInOpen && !event.attended ? (
          <>
            <Button asChild size="lg" className="h-11 px-5">
              <Link href="/hub/events/check-in">
                <Ticket aria-hidden data-icon="inline-start" />
                Check in now
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-4">
              <Link href={memberHref(event.slug)}>See details</Link>
            </Button>
          </>
        ) : (
          <Button asChild size="lg" className="h-11 px-5">
            <Link href={memberHref(event.slug)}>
              {label}
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        )}
      </div>
    </section>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof Clock3; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-1.5">
      <dt>
        <Icon aria-hidden className="mt-0.5 size-4 text-muted-foreground" />
        <span className="sr-only">{label}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The viewer's own upcoming events, as compact cards. */
export function MyEvents({ events, now }: { events: EventCard[]; now: Date }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => {
        const cancelled = event.status === "cancelled";
        return (
          <li key={event.id} className="relative flex gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow focus-within:ring-ring hover:shadow-md">
            <DateTile date={event.startsAt} size="sm" tone={event.tone} muted={cancelled} />
            <div className="min-w-0 space-y-1.5">
              <p className="leading-snug font-semibold">
                <Link href={memberHref(event.slug)} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
                  {event.title}
                </Link>
              </p>
              <p className="text-sm text-muted-foreground">
                {cancelled ? event.cancelReason : `${phaseLabel(event, now)} · ${placeLabel(event)}`}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {cancelled ? <PhasePill phase="cancelled" label="Cancelled" /> : event.mine && <MySignUpPill mine={event.mine} />}
                {!cancelled && <HelpingPill roles={event.helping} />}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function rowTime(event: EventCard): string {
  return isOneDay(event) ? eventHours(event) : eventDay(event);
}

/** Upcoming events by month, with spots and the viewer's own status. */
export function UpcomingEvents({ events, now }: { events: EventCard[]; now: Date }) {
  return (
    <div className="space-y-8">
      {groupByMonthOf(events, (event) => event.startsAt).map((month) => (
        <section key={month.key} aria-labelledby={`month-${month.key}`}>
          <h3 id={`month-${month.key}`} className="mb-3 flex items-center gap-3 font-display text-lg font-semibold">
            {month.label}
            <span aria-hidden className="h-px flex-1 bg-border/80" />
          </h3>
          <DataList>
            {month.items.map((event) => {
              const phase = eventPhase(event, now);
              const cancelled = phase === "cancelled";
              const spots = availability(event, now);
              return (
                <DataListItem
                  key={event.id}
                  href={memberHref(event.slug)}
                  leading={<DateTile date={event.startsAt} size="sm" tone={event.tone} muted={cancelled} />}
                  title={
                    <>
                      <span className={cn(cancelled && "text-muted-foreground line-through decoration-coral/70")}>{event.title}</span>
                      <span className="sr-only">, {formatDay(event.startsAt, "long")}</span>
                    </>
                  }
                  description={cancelled && event.cancelReason ? event.cancelReason : `${rowTime(event)} · ${placeLabel(event)}`}
                  meta={
                    <>
                      {cancelled ? (
                        <PhasePill phase="cancelled" label="Cancelled" />
                      ) : (
                        <>
                          {(phase === "live" || phase === "today") && <PhasePill phase={phase} label={phaseLabel(event, now)} />}
                          <KindPill kind={event.kind} tone={event.tone} />
                          {event.checkInOpen && !event.attended && <CheckInPill />}
                          {event.mine && <MySignUpPill mine={event.mine} />}
                          <HelpingPill roles={event.helping} />
                        </>
                      )}
                    </>
                  }
                  trailing={!cancelled && spots ? <span className="hidden max-w-28 text-right text-xs text-balance text-muted-foreground sm:block">{spots}</span> : undefined}
                />
              );
            })}
          </DataList>
        </section>
      ))}
    </div>
  );
}

/** Past events, newest first, with recaps and the viewer's own attendance. */
export function PastEvents({ events }: { events: EventCard[] }) {
  return (
    <DataList aria-label="Past events">
      {events.map((event) => (
        <DataListItem
          key={event.id}
          href={memberHref(event.slug)}
          leading={<DateTile date={event.startsAt} size="sm" tone={event.tone} muted />}
          title={event.title}
          description={event.summary || EVENT_KIND_META[event.kind].label}
          meta={
            <>
              <span>{eventDay(event, "full")}</span>
              {event.attended && <AttendedPill />}
            </>
          }
          trailing={
            event.hasRecap ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`${memberHref(event.slug)}#recap`} aria-label={`Recap of ${event.title}`}>
                  <NotebookText aria-hidden data-icon="inline-start" />
                  Recap
                </Link>
              </Button>
            ) : undefined
          }
        />
      ))}
    </DataList>
  );
}
